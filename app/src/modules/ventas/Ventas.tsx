import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { BotonVoz } from '../../ui/BotonVoz';
import { TecladoNumerico } from '../../ui/TecladoNumerico';
import { ImagenProducto } from '../../ui/ImagenProducto';
import { HojaInferior, Vacio } from '../../ui/comunes';
import { useCarrito } from '../../state/CarritoContext';
import { useApp } from '../../state/AppContext';
import { buscar, type ResultadoBusqueda } from '../../db/busqueda';
import { frecuentes, listarProductos, activarDelCatalogo, fijarProducto } from '../../db/repos';
import { ordenarCategorias, iconoCategoria } from '../../lib/categorias';
import { ultimaCanasta, huboVentaHoy } from '../../db/loDeSiempre';
import { fiar, abonar, clientesPorFrecuencia, crearCliente } from '../../db/fiado';
import { sumarImpacto } from '../../db/impacto';
import { parsearComando, confirmacionDe } from '../../lib/comandoVoz';
import { precioAtipico } from '../../lib/reglas';
import { leerConVoz } from '../../api';
import { pesos } from '../../lib/format';
import { bipExito, bipError } from '../../lib/sonido';
import type { ProductoTienda, ItemCanasta } from '../../types';

export default function Ventas() {
  const nav = useNavigate();
  const { items, total, agregarProducto, agregarGenerico, cambiarCantidad, eliminar, vaciar, restaurar } = useCarrito();
  const { modoAyudante, mostrarFranja, confirmacionHablada } = useApp();

  const [consulta, setConsulta] = useState('');
  const [resultados, setResultados] = useState<ResultadoBusqueda[]>([]);
  const [grilla, setGrilla] = useState<ProductoTienda[]>([]);
  // Catálogo activo de la tienda + chip de categoría seleccionada, para dar
  // paridad con "Mi mercancía" (A-13). Sin categoría = frecuentes (lo de antes).
  const [todos, setTodos] = useState<ProductoTienda[]>([]);
  const [categoria, setCategoria] = useState<string>('');
  const [hojaOtro, setHojaOtro] = useState(false);
  const [haySiempre, setHaySiempre] = useState(false);
  const [avisoVoz, setAvisoVoz] = useState('');
  const [comandoAbierto, setComandoAbierto] = useState(false);
  // Contador de pulso: cambia cada vez que se agrega algo a la canasta para
  // reanimar (aparece-pop) el total como micro-interacción.
  const [pulso, setPulso] = useState(0);

  const cargarGrilla = useCallback(async () => {
    setGrilla(await frecuentes(16));
    setTodos(await listarProductos());
  }, []);

  useEffect(() => {
    cargarGrilla();
    huboVentaHoy().then(setHaySiempre);
  }, [cargarGrilla]);

  // Categorías disponibles (ordenadas) y la grilla que se muestra según el chip.
  const categorias = useMemo(
    () => ordenarCategorias(Array.from(new Set(todos.map((p) => p.categoria)))),
    [todos],
  );
  const grillaMostrada = useMemo(() => {
    if (!categoria) return grilla;
    return todos
      .filter((p) => p.categoria === categoria)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [categoria, grilla, todos]);

  const decir = useCallback(
    (frase: string) => {
      setAvisoVoz(frase);
      if (confirmacionHablada) leerConVoz(frase).catch(() => {});
      setTimeout(() => setAvisoVoz(''), 4000);
    },
    [confirmacionHablada],
  );

  // "Lo de siempre": repite la última venta cargándola en la canasta.
  const loDeSiempre = useCallback(async () => {
    const canasta = await ultimaCanasta();
    if (!canasta) {
      setHaySiempre(false);
      return;
    }
    restaurar(canasta);
    bipExito();
    decir('Listo, le puse lo de siempre.');
  }, [restaurar, decir]);

  // Comando conversacional de voz: "fíame cinco mil a Don Luis", "véndame una Coca-Cola".
  const onComando = useCallback(
    async (texto: string) => {
      const cmd = parsearComando(texto);
      if (cmd.accion === 'fiar' || cmd.accion === 'abonar') {
        if (!cmd.monto || !cmd.cliente) {
          setConsulta(texto);
          decir('No entendí el monto o el cliente. Inténtelo otra vez.');
          bipError();
          return;
        }
        const clientes = await clientesPorFrecuencia();
        const norm = (s: string) => s.toLowerCase().trim();
        let cli = clientes.find((c) => norm(c.nombre).includes(norm(cmd.cliente!)) || norm(cmd.cliente!).includes(norm(c.nombre)));
        if (!cli) cli = await crearCliente(cmd.cliente);
        if (cmd.accion === 'fiar') await fiar(cli.id, cmd.monto);
        else await abonar(cli.id, cmd.monto);
        bipExito();
        decir(confirmacionDe({ ...cmd, cliente: cli.nombre }, true));
        return;
      }
      // vender / buscar: busca el producto y lo agrega.
      const q = cmd.producto ?? texto;
      setConsulta(q);
      const r = await buscar(q);
      if (r[0]) {
        await agregarDesdeResultado(r[0]);
        decir(confirmacionDe(cmd, true));
      } else {
        decir(`No encontré «${q}». Búsquelo o use «Otro».`);
        bipError();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [decir],
  );

  // Búsqueda fuzzy en vivo (con pequeño retraso para no saturar).
  useEffect(() => {
    const q = consulta.trim();
    if (q.length < 2) {
      setResultados([]);
      return;
    }
    let activo = true;
    const t = setTimeout(async () => {
      const r = await buscar(q);
      if (activo) setResultados(r);
    }, 180);
    return () => {
      activo = false;
      clearTimeout(t);
    };
  }, [consulta]);

  const agregarDesdeResultado = useCallback(
    async (r: ResultadoBusqueda) => {
      if (r.tipo === 'tienda' && r.productoTienda) {
        agregarProducto(r.productoTienda);
      } else if (r.tipo === 'catalogo' && r.catalogo) {
        const p = await activarDelCatalogo(r.catalogo, r.catalogo.precio_sugerido ?? 0);
        agregarProducto(p);
        cargarGrilla();
      }
      bipExito();
      setPulso((n) => n + 1);
      setConsulta('');
      setResultados([]);
    },
    [agregarProducto, cargarGrilla],
  );

  const onVoz = useCallback(
    async (texto: string) => {
      setConsulta(texto);
      const r = await buscar(texto);
      if (r[0]) await agregarDesdeResultado(r[0]);
    },
    [agregarDesdeResultado],
  );

  const vaciarConDeshacer = () => {
    const previo: ItemCanasta[] = [...items];
    vaciar();
    mostrarFranja('Canasta vaciada', () => restaurar(previo));
  };

  return (
    <Layout titulo="Vender">
      <div className="flex flex-col gap-3 pb-4">
        {modoAyudante && (
          <div className="rounded-xl2 border-2 border-amarillo-borde bg-amarillo-franja px-4 py-2 text-base font-semibold text-tinta">
            🧑‍🤝‍🧑 Modo ayudante activo — las ventas quedan a nombre del ayudante.
          </div>
        )}

        {/* Buscador + cámara + voz */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              className="input-grande"
              placeholder="Buscar producto…"
              value={consulta}
              onChange={(e) => setConsulta(e.target.value)}
              inputMode="search"
              autoComplete="off"
            />
          </div>
          <button
            onClick={() => nav('/escaneo')}
            aria-label="Escanear con la cámara"
            className="btn-azul min-h-toque min-w-toque px-4 text-3xl"
          >
            📷
          </button>
          <BotonVoz onTexto={onVoz} etiqueta="Buscar por voz" />
        </div>

        {/* Acciones rápidas: lo de siempre + pedido hablado */}
        <div className="flex items-stretch gap-2">
          {haySiempre && (
            <button onClick={loDeSiempre} className="btn-gris flex-1 text-lg">
              🔁 Lo de siempre
            </button>
          )}
          <button onClick={() => setComandoAbierto(true)} className="btn-azul flex-1 text-lg">
            🎙️ Decir el pedido
          </button>
        </div>

        {avisoVoz && (
          <div className="rounded-xl2 border-2 border-marca-200 bg-marca-50 px-4 py-2 text-base font-semibold text-marca-700">
            {avisoVoz}
          </div>
        )}

        {/* Resultados de búsqueda */}
        {resultados.length > 0 && (
          <div className="tarjeta divide-y divide-gray-100 overflow-hidden">
            {resultados.map((r, i) => (
              <button
                key={`${r.tipo}-${r.productoTienda?.id ?? r.catalogo?.id ?? i}`}
                onClick={() => agregarDesdeResultado(r)}
                className="flex w-full min-h-toque items-center gap-3 px-3 py-3 text-left active:bg-marca-50"
              >
                <ImagenProducto
                  nombre={r.nombre}
                  categoria={r.categoria}
                  ean={r.ean}
                  imagen={r.imagen}
                  foto={r.productoTienda?.foto}
                  size={44}
                />
                <span className="flex-1">
                  <span className="block text-lg font-semibold">{r.nombre}</span>
                  {r.tipo === 'catalogo' && <span className="text-sm text-gray-500">Activar del catálogo</span>}
                </span>
                <span className="text-lg font-bold text-marca-600">{r.precio != null ? pesos(r.precio) : '—'}</span>
              </button>
            ))}
          </div>
        )}

        {/* Sin resultados: ofrecer agregar el producto buscado */}
        {consulta.trim().length >= 2 && resultados.length === 0 && (
          <div className="tarjeta flex flex-col items-center gap-3 p-5 text-center">
            <span className="text-4xl">🤔</span>
            <p className="text-lg font-semibold text-tinta">No lo encontré</p>
            <button
              onClick={() => nav('/agregar', { state: { nombre: consulta.trim() } })}
              className="btn-principal w-full text-lg"
            >
              ➕ Agregar este producto
            </button>
          </div>
        )}

        {/* Chips de categoría (paridad con Mi mercancía, A-13) */}
        {categorias.length > 0 && consulta.trim().length < 2 && (
          <div className="flex gap-2 overflow-x-auto scrollbar-oculto pb-1">
            <button
              onClick={() => setCategoria('')}
              className={`chip min-h-toque whitespace-nowrap px-4 ${categoria === '' ? 'bg-marca-600 text-white' : 'bg-white border-2 border-gray-200 text-tinta'}`}
            >
              ⭐ Frecuentes
            </button>
            {categorias.map((c) => (
              <button
                key={c}
                onClick={() => setCategoria((actual) => (actual === c ? '' : c))}
                className={`chip min-h-toque flex items-center gap-1 whitespace-nowrap px-4 ${categoria === c ? 'bg-marca-500 text-white' : 'bg-white border-2 border-gray-200 text-tinta'}`}
              >
                <span aria-hidden>{iconoCategoria(c)}</span>
                {c}
              </button>
            ))}
          </div>
        )}

        {/* Grilla de productos (frecuentes o por categoría) */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {grillaMostrada.map((p) => (
            <BotonProducto
              key={p.id}
              producto={p}
              onTocar={() => {
                agregarProducto(p);
                bipExito();
                setPulso((n) => n + 1);
              }}
              onFijarToggle={async () => {
                await fijarProducto(p.id, !p.fijado);
                cargarGrilla();
              }}
            />
          ))}
          <button
            onClick={() => setHojaOtro(true)}
            className="tarjeta flex min-h-[140px] flex-col items-center justify-center gap-1 border-2 border-dashed border-gray-300 p-2 active:scale-[0.98]"
          >
            <span className="text-3xl">➕</span>
            <span className="text-lg font-bold">Otro</span>
          </button>
        </div>

        {grilla.length === 0 && resultados.length === 0 && consulta.trim().length < 2 && (
          <Vacio icono="📦" texto="Aún no tiene productos frecuentes. Busque o use «Otro»." />
        )}
      </div>

      {/* Canasta fija inferior */}
      <div className="sticky bottom-0 -mx-3 mt-2 border-t-2 border-gray-200 bg-white px-3 pb-3 pt-2 shadow-flotante">
        {items.length === 0 ? (
          <p className="py-3 text-center text-lg text-gray-500">La canasta está vacía</p>
        ) : (
          <>
            <div className="max-h-44 overflow-y-auto scrollbar-oculto">
              {items.map((it, idx) => (
                <div key={idx} className="flex items-center gap-2 border-b border-gray-100 py-2">
                  <span className="flex-1 truncate text-lg font-semibold">{it.nombre}</span>
                  <button onClick={() => cambiarCantidad(idx, -1)} className="btn-gris h-14 w-14 !px-0 text-2xl" aria-label="Quitar uno">
                    −
                  </button>
                  <span className="w-7 text-center text-xl font-bold tabular-nums">{it.cantidad}</span>
                  <button onClick={() => cambiarCantidad(idx, 1)} className="btn-gris h-14 w-14 !px-0 text-2xl" aria-label="Agregar uno">
                    +
                  </button>
                  <span className="w-20 text-right text-lg font-bold tabular-nums">{pesos(it.precioUnit * it.cantidad)}</span>
                  <button onClick={() => eliminar(idx)} className="btn-rojo h-14 w-14 !px-0 text-xl" aria-label="Borrar">
                    🗑
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between">
              <button onClick={vaciarConDeshacer} className="btn-gris text-rojo">
                🧹 Vaciar
              </button>
              <div className="text-right">
                <div className="text-sm text-gray-500">Total</div>
                <div key={pulso} className="aparece-pop text-cifra font-extrabold leading-none tabular-nums">{pesos(total)}</div>
              </div>
            </div>
          </>
        )}
        <button
          onClick={() => nav('/cobrar')}
          disabled={items.length === 0}
          className="btn-principal mt-2 disabled:opacity-40"
        >
          💵 Cobrar {items.length > 0 ? pesos(total) : ''}
        </button>
      </div>

      {/* Hoja "Otro" */}
      <HojaOtro
        abierto={hojaOtro}
        onCerrar={() => setHojaOtro(false)}
        onGuardar={(nombre, precio) => {
          agregarGenerico(nombre, precio);
          bipExito();
          setPulso((n) => n + 1);
          setHojaOtro(false);
        }}
      />

      {/* Hoja "Decir el pedido" — comando de voz conversacional */}
      <HojaInferior abierto={comandoAbierto} onCerrar={() => setComandoAbierto(false)} titulo="🎙️ Dígame qué hacer">
        <div className="flex flex-col items-center gap-4 pb-2">
          <p className="text-center text-lg text-gray-600">Toque el micrófono y hable claro. Por ejemplo:</p>
          <ul className="w-full space-y-1 text-base text-tinta">
            <li className="rounded-xl2 bg-white px-3 py-2">«Véndame una Coca-Cola personal»</li>
            <li className="rounded-xl2 bg-white px-3 py-2">«Fíame cinco mil a Don Luis»</li>
            <li className="rounded-xl2 bg-white px-3 py-2">«Abóname tres mil a Marta»</li>
          </ul>
          <BotonVoz
            onTexto={(t) => {
              setComandoAbierto(false);
              onComando(t);
            }}
            etiqueta="Hablar"
          />
          <p className="text-center text-sm text-gray-500">Si su equipo no tiene micrófono, use los botones de siempre.</p>
        </div>
      </HojaInferior>
    </Layout>
  );
}

// Botón grande de producto con pulsación larga para fijar.
function BotonProducto({
  producto,
  onTocar,
  onFijarToggle,
}: {
  producto: ProductoTienda;
  onTocar: () => void;
  onFijarToggle: () => void;
}) {
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const largaActiva = useRef(false);

  const iniciar = () => {
    largaActiva.current = false;
    temporizador.current = setTimeout(() => {
      largaActiva.current = true;
      onFijarToggle();
    }, 600);
  };
  const terminar = () => {
    if (temporizador.current) clearTimeout(temporizador.current);
  };
  const click = () => {
    if (largaActiva.current) {
      largaActiva.current = false;
      return;
    }
    onTocar();
  };

  return (
    <button
      onClick={click}
      onPointerDown={iniciar}
      onPointerUp={terminar}
      onPointerLeave={terminar}
      onContextMenu={(e) => e.preventDefault()}
      className="tarjeta relative flex min-h-[140px] flex-col items-center justify-start gap-1 p-2 text-center active:scale-[0.98]"
    >
      {producto.fijado && <span className="absolute right-2 top-1 text-lg" aria-label="Fijado">📌</span>}
      <ImagenProducto
        nombre={producto.nombre}
        categoria={producto.categoria}
        ean={producto.ean}
        foto={producto.foto}
        imagen={producto.imagen}
        size={68}
      />
      <span className="line-clamp-2 text-base font-bold leading-tight">{producto.nombre}</span>
      <span className="mt-auto text-xl font-extrabold text-marca-600 tabular-nums">{pesos(producto.precio)}</span>
    </button>
  );
}

function HojaOtro({
  abierto,
  onCerrar,
  onGuardar,
}: {
  abierto: boolean;
  onCerrar: () => void;
  onGuardar: (nombre: string, precio: number) => void;
}) {
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState(0);
  const [confirmandoAtipico, setConfirmandoAtipico] = useState(false);

  useEffect(() => {
    if (abierto) {
      setNombre('');
      setPrecio(0);
      setConfirmandoAtipico(false);
    }
  }, [abierto]);

  // Anti-error de precio: avisa antes de agregar un valor atípico.
  const aviso = precioAtipico(nombre.trim() || 'este producto', precio, null);

  const intentarAgregar = () => {
    if (precio <= 0) return;
    if (aviso && !confirmandoAtipico) {
      setConfirmandoAtipico(true);
      bipError();
      return;
    }
    if (confirmandoAtipico) sumarImpacto('precios').catch(() => {});
    onGuardar(nombre.trim(), precio);
  };

  return (
    <HojaInferior abierto={abierto} onCerrar={onCerrar} titulo="Otro producto">
      <div className="flex flex-col gap-3">
        <input
          className="input-grande"
          placeholder="Nombre (opcional)"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
        <TecladoNumerico valorInicial={0} onCambio={(v) => { setPrecio(v); setConfirmandoAtipico(false); }} comoPesos />
        {aviso && confirmandoAtipico && (
          <div className="rounded-xl2 border-2 border-amarillo-borde bg-amarillo-franja px-4 py-3 text-base font-semibold text-tinta">
            {aviso} Toque otra vez para confirmar.
          </div>
        )}
        <button
          onClick={intentarAgregar}
          disabled={precio <= 0}
          className="btn-principal disabled:opacity-40"
        >
          ➕ Agregar {precio > 0 ? pesos(precio) : ''}
        </button>
      </div>
    </HojaInferior>
  );
}
