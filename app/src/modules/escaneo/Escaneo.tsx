import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { Layout } from '../../ui/Layout';
import { TecladoNumerico } from '../../ui/TecladoNumerico';
import { ImagenProducto } from '../../ui/ImagenProducto';
import { useCarrito } from '../../state/CarritoContext';
import { buscarPorEan, catalogoPorEan, recibirMercancia, activarDelCatalogo, crearProducto } from '../../db/repos';
import { buscarProductoPorEan } from '../../api';
import { pesos } from '../../lib/format';
import { bipEscaneo, vibrar, bipError } from '../../lib/sonido';
import type { ProductoCatalogo } from '../../types';

type Modo = 'venta' | 'recepcion';
const REGION = 'lector-camara';

export default function Escaneo() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const { agregarProducto } = useCarrito();

  const [modo, setModo] = useState<Modo>(params.get('modo') === 'recepcion' ? 'recepcion' : 'venta');
  const [error, setError] = useState('');
  const [linterna, setLinterna] = useState(false);
  const [soportaLinterna, setSoportaLinterna] = useState(false);
  const [propuesta, setPropuesta] = useState<{ cat: ProductoCatalogo; code: string } | null>(null);
  const [nuevo, setNuevo] = useState<{ code: string } | null>(null);
  const [ultimos, setUltimos] = useState<{ nombre: string; ts: number }[]>([]);
  const [conteo, setConteo] = useState(0);
  const [codigoManual, setCodigoManual] = useState('');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const modoRef = useRef<Modo>(modo);
  const bloqueadoRef = useRef(false);
  const ultimoRef = useRef<{ code: string; ts: number }>({ code: '', ts: 0 });

  useEffect(() => {
    modoRef.current = modo;
  }, [modo]);

  // Bloquear/Desbloquear escaneo cuando hay una hoja abierta.
  useEffect(() => {
    bloqueadoRef.current = !!propuesta || !!nuevo;
  }, [propuesta, nuevo]);

  const detener = useCallback(async () => {
    const s = scannerRef.current;
    if (!s) return;
    try {
      if (s.isScanning) await s.stop();
      s.clear();
    } catch {
      /* ignore */
    }
  }, []);

  const manejarCodigo = useCallback(
    async (code: string) => {
      const limpio = code.trim();
      if (!limpio || bloqueadoRef.current) return;
      const ahora = Date.now();
      if (ultimoRef.current.code === limpio && ahora - ultimoRef.current.ts < 1500) return;
      ultimoRef.current = { code: limpio, ts: ahora };

      bipEscaneo();
      vibrar();

      const p = await buscarPorEan(limpio);
      if (p) {
        if (modoRef.current === 'recepcion') {
          await recibirMercancia(p.id, 1);
          setUltimos((u) => [{ nombre: p.nombre, ts: ahora }, ...u].slice(0, 3));
          setConteo((c) => c + 1);
        } else {
          agregarProducto(p);
          await detener();
          nav('/');
        }
        return;
      }

      const cat = catalogoPorEan(limpio);
      if (cat) {
        setPropuesta({ cat, code: limpio });
        return;
      }

      bipError();
      setNuevo({ code: limpio });
    },
    [agregarProducto, detener, nav],
  );

  const decodeRef = useRef(manejarCodigo);
  useEffect(() => {
    decodeRef.current = manejarCodigo;
  }, [manejarCodigo]);

  // Arrancar la cámara una sola vez.
  useEffect(() => {
    const instancia = new Html5Qrcode(REGION, { verbose: false });
    scannerRef.current = instancia;
    let cancelado = false;

    instancia
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 260, height: 260 } },
        (texto) => decodeRef.current(texto),
        () => {
          /* fallos de lectura por cuadro: ignorar */
        },
      )
      .then(() => {
        if (cancelado) return;
        try {
          const caps = instancia.getRunningTrackCapabilities() as { torch?: boolean };
          setSoportaLinterna(!!caps?.torch);
        } catch {
          /* sin capacidades */
        }
      })
      .catch(() => {
        if (!cancelado) setError('No pudimos abrir la cámara. Revise el permiso o escriba el código a mano.');
      });

    return () => {
      cancelado = true;
      if (instancia.isScanning) instancia.stop().then(() => instancia.clear()).catch(() => {});
    };
  }, []);

  const alternarLinterna = async () => {
    const s = scannerRef.current;
    if (!s) return;
    try {
      await s.applyVideoConstraints({ advanced: [{ torch: !linterna }] } as unknown as MediaTrackConstraints);
      setLinterna((v) => !v);
    } catch {
      setSoportaLinterna(false);
    }
  };

  const cambiarModo = (m: Modo) => {
    setModo(m);
    setParams(m === 'recepcion' ? { modo: 'recepcion' } : {}, { replace: true });
  };

  const activar = async () => {
    if (!propuesta) return;
    const p = await activarDelCatalogo(propuesta.cat, propuesta.cat.precio_sugerido ?? 0);
    setPropuesta(null);
    if (modoRef.current === 'recepcion') {
      await recibirMercancia(p.id, 1);
      setUltimos((u) => [{ nombre: p.nombre, ts: Date.now() }, ...u].slice(0, 3));
      setConteo((c) => c + 1);
    } else {
      agregarProducto(p);
      await detener();
      nav('/');
    }
  };

  const finalizarRecepcion = async () => {
    await detener();
    nav('/');
  };

  return (
    <Layout titulo="Escanear" atras nav={false}>
      <div className="flex flex-col gap-3 pb-6">
        {/* Selector de modo */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => cambiarModo('venta')}
            className={`min-h-toque rounded-xl2 px-3 py-3 text-lg font-bold ${modo === 'venta' ? 'bg-marca-600 text-white' : 'btn-gris'}`}
          >
            🛒 Vender
          </button>
          <button
            onClick={() => cambiarModo('recepcion')}
            className={`min-h-toque rounded-xl2 px-3 py-3 text-lg font-bold ${modo === 'recepcion' ? 'bg-verde text-white' : 'btn-gris'}`}
          >
            📦 Recibí mercancía
          </button>
        </div>

        {error ? (
          <div className="tarjeta flex flex-col gap-3 p-4">
            <p className="text-lg font-semibold text-rojo">{error}</p>
            <p className="text-base text-gray-500">Escriba el código de barras a mano:</p>
            <div className="flex gap-2">
              <input
                className="input-grande"
                placeholder="Código de barras"
                inputMode="numeric"
                value={codigoManual}
                onChange={(e) => setCodigoManual(e.target.value)}
              />
              <button onClick={() => codigoManual.trim() && manejarCodigo(codigoManual)} className="btn-azul px-5 text-lg">
                Buscar
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-hidden rounded-xl2 border-4 border-marca-600 bg-black">
              <div id={REGION} className="w-full" style={{ minHeight: 300 }} />
            </div>
            <p className="text-center text-base text-gray-500">
              {modo === 'venta' ? 'Apunte al código de barras del producto.' : 'Escanee uno por uno; suma solo.'}
            </p>
            {soportaLinterna && (
              <button onClick={alternarLinterna} className="btn-gris min-h-toque text-lg">
                {linterna ? '🔦 Apagar linterna' : '🔦 Prender linterna'}
              </button>
            )}
          </>
        )}

        {/* Panel de recepción */}
        {modo === 'recepcion' && (
          <div className="tarjeta flex flex-col gap-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">Recibidas</span>
              <span className="text-cifra font-extrabold tabular-nums text-verde">{conteo}</span>
            </div>
            {ultimos.length > 0 && (
              <ul className="flex flex-col gap-1">
                {ultimos.map((u, i) => (
                  <li key={u.ts + '-' + i} className="flex items-center gap-2 text-base">
                    <span className="text-verde">✓</span>
                    <span className="flex-1 truncate">{u.nombre}</span>
                  </li>
                ))}
              </ul>
            )}
            <button onClick={finalizarRecepcion} className="btn-principal mt-1">
              ✓ Listo
            </button>
          </div>
        )}
      </div>

      {/* Propuesta: producto del catálogo no activo */}
      {propuesta && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40" onClick={() => setPropuesta(null)}>
          <div className="franja-entra rounded-t-xl2 bg-humo p-4 pb-8 shadow-flotante" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-2 text-2xl font-bold">¿Agregar este producto?</h2>
            <p className="text-lg font-semibold">{propuesta.cat.nombre}</p>
            <p className="mb-4 text-base text-gray-500">
              Precio sugerido: {propuesta.cat.precio_sugerido != null ? pesos(propuesta.cat.precio_sugerido) : '—'}
            </p>
            <div className="flex gap-2">
              <button onClick={() => setPropuesta(null)} className="btn-gris flex-1">
                Ahora no
              </button>
              <button onClick={activar} className="btn-principal flex-[2]">
                ✓ Sí, agregar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Producto desconocido */}
      {nuevo && (
        <FormaNuevo
          code={nuevo.code}
          onCerrar={() => setNuevo(null)}
          onGuardar={async (nombre, precio, extra) => {
            const p = await crearProducto({
              nombre,
              precio,
              ean: nuevo.code,
              imagen: extra?.imagen ?? undefined,
              categoria: extra?.categoria ?? undefined,
            });
            setNuevo(null);
            if (modoRef.current === 'recepcion') {
              await recibirMercancia(p.id, 1);
              setUltimos((u) => [{ nombre: p.nombre, ts: Date.now() }, ...u].slice(0, 3));
              setConteo((c) => c + 1);
            } else {
              agregarProducto(p);
              await detener();
              nav('/');
            }
          }}
        />
      )}
    </Layout>
  );
}

function FormaNuevo({
  code,
  onCerrar,
  onGuardar,
}: {
  code: string;
  onCerrar: () => void;
  onGuardar: (nombre: string, precio: number, extra?: { imagen?: string | null; categoria?: string | null }) => void;
}) {
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState(0);
  const [imagen, setImagen] = useState<string | null>(null);
  const [categoria, setCategoria] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(true);
  const [encontrado, setEncontrado] = useState(false);

  // Autocompletar nombre/imagen consultando el catálogo + Open Food Facts.
  // Si no hay internet o no aparece, queda como antes: solo pedir nombre y precio.
  useEffect(() => {
    let activo = true;
    setBuscando(true);
    buscarProductoPorEan(code)
      .then((r) => {
        if (!activo) return;
        if (r.disponible) {
          if (r.nombre) setNombre(r.nombre);
          setImagen(r.imagen ?? null);
          setCategoria(r.categoria ?? null);
          setEncontrado(true);
        }
      })
      .catch(() => {
        /* sin conexión: respaldo manual */
      })
      .finally(() => {
        if (activo) setBuscando(false);
      });
    return () => {
      activo = false;
    };
  }, [code]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40" onClick={onCerrar}>
      <div className="franja-entra max-h-[90vh] overflow-y-auto rounded-t-xl2 bg-humo p-4 pb-8 shadow-flotante" onClick={(e) => e.stopPropagation()}>
        {buscando ? (
          <>
            <h2 className="mb-1 text-2xl font-bold">Buscando el producto…</h2>
            <p className="mb-3 text-base text-gray-500">Un momento, estoy mirando si lo conozco. Código: {code}</p>
          </>
        ) : encontrado ? (
          <>
            <h2 className="mb-1 text-2xl font-bold">¡Lo encontré!</h2>
            <p className="mb-3 text-base text-gray-500">Revise el nombre y póngale el precio. Código: {code}</p>
          </>
        ) : (
          <>
            <h2 className="mb-1 text-2xl font-bold">Este producto no está en mi memoria</h2>
            <p className="mb-3 text-base text-gray-500">¿Lo quiere agregar? Código: {code}</p>
          </>
        )}
        <div className="flex flex-col gap-3">
          {encontrado && (
            <div className="flex items-center gap-3">
              <ImagenProducto nombre={nombre} categoria={categoria} ean={code} imagen={imagen} size={56} />
              <span className="text-base text-gray-500">Le puse el nombre por usted; cámbielo si quiere.</span>
            </div>
          )}
          <input
            className="input-grande"
            placeholder="Nombre del producto"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            autoFocus={!encontrado}
          />
          <TecladoNumerico valorInicial={0} comoPesos onCambio={setPrecio} />
          <div className="flex gap-2">
            <button onClick={onCerrar} className="btn-gris flex-1">
              Cancelar
            </button>
            <button
              onClick={() => nombre.trim() && precio > 0 && onGuardar(nombre.trim(), precio, { imagen, categoria })}
              disabled={!nombre.trim() || precio <= 0}
              className="btn-principal flex-[2] disabled:opacity-40"
            >
              ✓ Agregar {precio > 0 ? pesos(precio) : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
