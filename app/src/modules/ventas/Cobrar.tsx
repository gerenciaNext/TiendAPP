import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { Layout } from '../../ui/Layout';
import { BotonVoz } from '../../ui/BotonVoz';
import { TecladoNumerico } from '../../ui/TecladoNumerico';
import { Avatar, HojaInferior, Cargando } from '../../ui/comunes';
import { useCarrito } from '../../state/CarritoContext';
import { useApp } from '../../state/AppContext';
import { registrarVenta, anularVenta } from '../../db/ventas';
import { fiar, clientesPorFrecuencia, crearCliente } from '../../db/fiado';
import { comprobantePara } from '../../db/dian';
import { getAjuste } from '../../db/repos';
import { sumarImpacto } from '../../db/impacto';
import { urlPublica, apiFetch } from '../../lib/api';
import { uid } from '../../lib/id';
import { pesos } from '../../lib/format';
import { bipPago, bipVentaCerrada } from '../../lib/sonido';
import { leerConVoz } from '../../api';
import { revisarLeyZanahoria, LEY_ZANAHORIA_DEFECTO, type LeyZanahoriaConfig } from '../../lib/reglas';
import { VerificarComprobante } from './VerificarComprobante';
import type { PagoVenta, Venta, ClienteFiado } from '../../types';

type Vista = 'metodos' | 'efectivo' | 'qr' | 'fiar' | 'mixto';
const ATAJOS = [1000, 2000, 5000, 10000, 20000, 50000, 100000];

export default function Cobrar() {
  const nav = useNavigate();
  const { items, total, vaciar } = useCarrito();
  const { modoAyudante, mostrarFranja, confirmacionHablada } = useApp();

  const [descuento, setDescuento] = useState(0);
  const [vista, setVista] = useState<Vista>('metodos');
  const [editandoTotal, setEditandoTotal] = useState(false);
  const [ventaHecha, setVentaHecha] = useState<Venta | null>(null);
  const [avisoLicor, setAvisoLicor] = useState<{ mensaje: string; bloquear: boolean } | null>(null);
  // Guarda contra doble toque: una segunda pulsación mientras se registra
  // la venta no debe abrir un segundo registro (F-21). El ref bloquea de
  // forma síncrona; el estado deshabilita los botones de cierre.
  const [procesando, setProcesando] = useState(false);
  const procesandoRef = useRef(false);

  const totalFinal = Math.max(0, total - descuento);

  useEffect(() => {
    getAjuste<LeyZanahoriaConfig>('leyZanahoria', LEY_ZANAHORIA_DEFECTO).then((cfg) => {
      const aviso = revisarLeyZanahoria(items, cfg);
      if (aviso) {
        setAvisoLicor({ mensaje: aviso.mensaje, bloquear: aviso.bloquear });
        sumarImpacto('licor').catch(() => {});
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Si llegan aquí sin canasta y no hay venta hecha, devolver a Vender.
  useEffect(() => {
    if (items.length === 0 && !ventaHecha) nav('/', { replace: true });
  }, [items.length, ventaHecha, nav]);

  const finalizar = useCallback(
    async (pagos: PagoVenta[], clienteFiadoId?: string | null) => {
      // Bloqueo síncrono: si ya hay una venta en curso, ignorar el toque.
      if (procesandoRef.current) return;
      procesandoRef.current = true;
      setProcesando(true);
      try {
        const venta = await registrarVenta({
          items,
          pagos,
          descuento,
          hechaPor: modoAyudante ? 'ayudante' : 'dueno',
          clienteFiadoId: clienteFiadoId ?? null,
        });
        const montoFiado = pagos.filter((p) => p.metodo === 'fiado').reduce((s, p) => s + p.monto, 0);
        if (clienteFiadoId && montoFiado > 0) {
          await fiar(clienteFiadoId, montoFiado, venta.id);
        }
        bipVentaCerrada();
        // Confirmación hablada on-device (accesibilidad / baja visión).
        if (confirmacionHablada) {
          const cambio = pagos.reduce((s, p) => s + (p.cambio ?? 0), 0);
          let frase = `Vendió ${pesos(venta.total)}.`;
          if (cambio > 0) frase += ` Cambio ${pesos(cambio)}.`;
          if (montoFiado > 0) frase += ` Fió ${pesos(montoFiado)}.`;
          leerConVoz(frase).catch(() => {});
        }
        vaciar();
        setVentaHecha(venta);
      } catch {
        // Falló el registro: liberar el bloqueo para que pueda reintentar.
        procesandoRef.current = false;
        setProcesando(false);
      }
    },
    [items, descuento, modoAyudante, vaciar, confirmacionHablada],
  );

  const terminar = (venta: Venta) => {
    mostrarFranja(
      `Venta de ${pesos(venta.total)} registrada`,
      async () => {
        await anularVenta(venta.id, 'Deshacer');
      },
      30,
    );
    nav('/', { replace: true });
  };

  if (ventaHecha) {
    return <Finalizada venta={ventaHecha} onTerminar={() => terminar(ventaHecha)} />;
  }

  return (
    <Layout titulo="Cobrar" atras nav={false}>
      <div className="flex flex-col gap-4 pb-6">
        {/* Total grande, editable */}
        <button
          onClick={() => setEditandoTotal(true)}
          className="tarjeta flex flex-col items-center gap-1 px-4 py-6 active:scale-[0.99]"
        >
          <span className="text-base font-semibold text-gray-500">Total a cobrar (toque para ajustar)</span>
          <span className="text-cifra-xl font-extrabold leading-none tabular-nums">{pesos(totalFinal)}</span>
          {descuento > 0 && (
            <span className="chip bg-amarillo-franja text-tinta">Descuento {pesos(descuento)}</span>
          )}
        </button>

        {vista === 'metodos' && (
          <div className="grid grid-cols-2 gap-3">
            <BotonMetodo icono="💵" texto="Efectivo" onClick={() => setVista('efectivo')} />
            <BotonMetodo icono="📲" texto="Nequi / QR" onClick={() => setVista('qr')} />
            <BotonMetodo icono="📒" texto="Fiar" onClick={() => setVista('fiar')} />
            <BotonMetodo icono="➗" texto="Pago mixto" onClick={() => setVista('mixto')} />
          </div>
        )}

        {vista === 'efectivo' && (
          <Efectivo total={totalFinal} procesando={procesando} onVolver={() => setVista('metodos')} onListo={(recibido, cambio) => finalizar([{ metodo: 'efectivo', monto: totalFinal, recibido, cambio }])} />
        )}

        {vista === 'qr' && (
          <Qr total={totalFinal} procesando={procesando} onVolver={() => setVista('metodos')} onConfirmar={() => finalizar([{ metodo: 'qr', monto: totalFinal, detalle: 'Nequi' }])} />
        )}

        {vista === 'fiar' && (
          <Fiar
            procesando={procesando}
            onVolver={() => setVista('metodos')}
            onSeleccionar={(cli) => finalizar([{ metodo: 'fiado', monto: totalFinal }], cli.id)}
          />
        )}

        {vista === 'mixto' && (
          <Mixto total={totalFinal} procesando={procesando} onVolver={() => setVista('metodos')} onListo={(pagos, clienteFiadoId) => finalizar(pagos, clienteFiadoId)} />
        )}
      </div>

      {/* Ajustar total / descuento */}
      <HojaInferior abierto={editandoTotal} onCerrar={() => setEditandoTotal(false)} titulo="Ajustar el total">
        <div className="flex flex-col gap-3">
          <p className="text-base text-gray-500">
            Escriba el valor final que le va a cobrar. La diferencia queda como descuento.
          </p>
          <TecladoNumerico
            valorInicial={totalFinal}
            comoPesos
            modoReemplazo
            onCambio={(v) => setDescuento(Math.max(0, total - v))}
          />
          <button onClick={() => setEditandoTotal(false)} className="btn-principal">
            ✓ Listo
          </button>
        </div>
      </HojaInferior>

      {/* Reloj de Ley Zanahoria */}
      <HojaInferior abierto={!!avisoLicor} onCerrar={() => !avisoLicor?.bloquear && setAvisoLicor(null)} titulo="🍺🕐 Ley Zanahoria">
        <div className="flex flex-col gap-3">
          <p className="text-lg">{avisoLicor?.mensaje}</p>
          {avisoLicor?.bloquear ? (
            <button onClick={() => nav('/', { replace: true })} className="btn-principal">
              Entendido, no vender ahora
            </button>
          ) : (
            <div className="flex gap-2">
              <button onClick={() => nav('/', { replace: true })} className="btn-gris flex-1">
                Mejor no
              </button>
              <button onClick={() => setAvisoLicor(null)} className="btn-rojo flex-[2]">
                Vender de todas formas
              </button>
            </div>
          )}
        </div>
      </HojaInferior>
    </Layout>
  );
}

function BotonMetodo({ icono, texto, onClick }: { icono: string; texto: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="tarjeta flex min-h-[100px] flex-col items-center justify-center gap-2 p-3 text-xl font-bold active:scale-[0.98]">
      <span className="text-4xl">{icono}</span>
      {texto}
    </button>
  );
}

// ----------------------------- EFECTIVO -----------------------------
function Efectivo({ total, procesando, onVolver, onListo }: { total: number; procesando: boolean; onVolver: () => void; onListo: (recibido: number, cambio: number) => void }) {
  const [recibido, setRecibido] = useState(0);
  const cambio = recibido - total;

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-2xl font-bold">¿Cuánto le dio el cliente?</h2>
      <div className="grid grid-cols-3 gap-2">
        {ATAJOS.map((v) => (
          <button key={v} onClick={() => setRecibido((r) => r + v)} className="btn-gris min-h-toque text-lg tabular-nums">
            {pesos(v)}
          </button>
        ))}
        <button onClick={() => setRecibido(total)} className="btn-azul col-span-3 min-h-toque text-xl">
          Pago exacto
        </button>
      </div>

      <TecladoNumerico valorInicial={0} comoPesos onCambio={setRecibido} />

      <div className="tarjeta flex flex-col items-center gap-1 px-4 py-4">
        <span className="text-base text-gray-500">Recibido {pesos(recibido)}</span>
        <span className="text-base font-semibold text-gray-500">Cambio</span>
        <span className={`text-cifra-xl font-extrabold leading-none tabular-nums ${cambio < 0 ? 'text-rojo' : 'text-verde'}`}>
          {pesos(Math.max(0, cambio))}
        </span>
        {cambio < 0 && <span className="text-rojo">Falta {pesos(-cambio)}</span>}
      </div>

      <div className="flex gap-2">
        <button onClick={onVolver} className="btn-gris flex-1">
          ← Volver
        </button>
        <button onClick={() => onListo(recibido || total, Math.max(0, cambio))} disabled={procesando} className="btn-principal flex-[2] disabled:opacity-40">
          {procesando ? 'Registrando…' : '✓ Listo'}
        </button>
      </div>
    </div>
  );
}

// ----------------------------- QR / NEQUI -----------------------------
function Qr({ total, procesando, onVolver, onConfirmar }: { total: number; procesando: boolean; onVolver: () => void; onConfirmar: () => void }) {
  const [dataUrl, setDataUrl] = useState('');
  const [pagado, setPagado] = useState(false);
  const [tardo, setTardo] = useState(false);
  const idRef = useRef(uid());

  useEffect(() => {
    const id = idRef.current;
    const url = urlPublica(`/pagar?id=${encodeURIComponent(id)}&monto=${total}`);
    QRCode.toDataURL(url, { width: 320, margin: 1 }).then(setDataUrl).catch(() => {});

    // Avisar al servidor (si hay). Sin conexión simplemente seguimos.
    apiFetch('/pago/crear', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, monto: total }),
    }).catch(() => {});

    let detenido = false;
    const sondeo = setInterval(async () => {
      try {
        const r = await apiFetch('/pago/estado/' + id, {}, 3000);
        const j = await r.json();
        if (!detenido && j?.estado === 'pagado') confirmar();
      } catch {
        /* offline: usar botón manual */
      }
    }, 2000);
    const limite = setTimeout(() => setTardo(true), 90000);

    function confirmar() {
      detenido = true;
      clearInterval(sondeo);
      bipPago();
      setPagado(true);
    }

    return () => {
      detenido = true;
      clearInterval(sondeo);
      clearTimeout(limite);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);

  if (pagado) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <span className="text-6xl">👛</span>
        <h2 className="text-cifra font-extrabold text-verde">¡Listo!</h2>
        <p className="text-2xl font-bold">Pagó {pesos(total)}</p>
        <button onClick={onConfirmar} disabled={procesando} className="btn-principal disabled:opacity-40">
          {procesando ? 'Registrando…' : '✓ Continuar'}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <h2 className="text-2xl font-bold">Cobro por QR — {pesos(total)}</h2>
      <div className="tarjeta flex items-center justify-center p-4">
        {dataUrl ? <img src={dataUrl} alt="Código QR de pago" width={280} height={280} /> : <Cargando texto="Generando QR…" />}
      </div>
      <p className="max-w-xs text-center text-lg">Que el cliente escanee con su Nequi o Daviplata.</p>
      {tardo && (
        <p className="rounded-xl2 bg-amarillo-franja px-4 py-2 text-center text-base font-semibold text-tinta">
          Está demorando. Verifique manualmente en su app del banco.
        </p>
      )}
      <button onClick={onConfirmar} disabled={procesando} className="btn-principal disabled:opacity-40">
        {procesando ? 'Registrando…' : '✓ Ya me pagó (confirmar)'}
      </button>

      {/* Verificador de comprobante (anti pantallazo falso) */}
      <details className="tarjeta w-full p-3">
        <summary className="cursor-pointer text-lg font-bold text-marca-700">🔎 Verificar comprobante</summary>
        <div className="mt-3">
          <VerificarComprobante montoEsperado={total} />
        </div>
      </details>

      <button onClick={onVolver} className="btn-gris w-full">
        ← Volver
      </button>
    </div>
  );
}

// ----------------------------- FIAR -----------------------------
function Fiar({ procesando, onVolver, onSeleccionar }: { procesando?: boolean; onVolver: () => void; onSeleccionar: (cli: ClienteFiado) => void }) {
  return (
    <SelectorCliente
      titulo="¿A quién le fía?"
      procesando={procesando}
      onVolver={onVolver}
      onElegir={onSeleccionar}
    />
  );
}

function SelectorCliente({
  titulo,
  procesando,
  onVolver,
  onElegir,
}: {
  titulo: string;
  procesando?: boolean;
  onVolver: () => void;
  onElegir: (cli: ClienteFiado) => void;
}) {
  const [clientes, setClientes] = useState<ClienteFiado[] | null>(null);
  const [filtro, setFiltro] = useState('');
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [creando, setCreando] = useState(false);
  // Guarda contra doble toque al crear un cliente nuevo: el ref bloquea de
  // forma síncrona para no crear dos clientes idénticos; el estado deshabilita
  // el botón mientras se guarda (A-10).
  const [guardando, setGuardando] = useState(false);
  const guardandoRef = useRef(false);

  const recargar = useCallback(async () => {
    setClientes(await clientesPorFrecuencia());
  }, []);
  useEffect(() => {
    recargar();
  }, [recargar]);

  const crear = async () => {
    if (guardandoRef.current) return;
    const nombre = nuevoNombre.trim();
    if (!nombre) return;
    guardandoRef.current = true;
    setGuardando(true);
    try {
      const c = await crearCliente(nombre);
      onElegir(c);
    } catch {
      guardandoRef.current = false;
      setGuardando(false);
    }
  };

  const lista = (clientes ?? []).filter((c) => c.nombre.toLowerCase().includes(filtro.trim().toLowerCase()));

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-2xl font-bold">{titulo}</h2>

      {creando ? (
        <div className="tarjeta flex flex-col gap-3 p-4">
          <div className="flex items-center gap-2">
            <input
              className="input-grande"
              placeholder="Nombre del cliente"
              value={nuevoNombre}
              onChange={(e) => setNuevoNombre(e.target.value)}
              autoFocus
            />
            <BotonVoz onTexto={setNuevoNombre} etiqueta="Dictar nombre" />
          </div>
          <div className="flex gap-2">
            <button onClick={() => setCreando(false)} className="btn-gris flex-1">
              Cancelar
            </button>
            <button onClick={crear} disabled={!nuevoNombre.trim() || procesando || guardando} className="btn-principal flex-[2] disabled:opacity-40">
              {procesando || guardando ? 'Registrando…' : '✓ Guardar y fiar'}
            </button>
          </div>
        </div>
      ) : (
        <>
          <input className="input-grande" placeholder="Buscar cliente…" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
          <button onClick={() => setCreando(true)} className="btn-azul min-h-toque text-xl">
            ➕ Cliente nuevo
          </button>
          <div className="flex flex-col gap-2">
            {clientes === null ? (
              <Cargando texto="Cargando clientes…" />
            ) : (
              lista.map((c) => (
                <button
                  key={c.id}
                  onClick={() => onElegir(c)}
                  disabled={procesando}
                  className="tarjeta flex min-h-toque items-center gap-3 px-4 py-3 text-left active:scale-[0.99] disabled:opacity-40"
                >
                  <Avatar nombre={c.nombre} foto={c.foto} size={44} />
                  <span className="flex-1 text-lg font-semibold">{c.nombre}</span>
                  {c.saldo > 0 && <span className="text-base font-bold text-rojo">Debe {pesos(c.saldo)}</span>}
                </button>
              ))
            )}
          </div>
        </>
      )}

      <button onClick={onVolver} className="btn-gris w-full">
        ← Volver
      </button>
    </div>
  );
}

// ----------------------------- PAGO MIXTO -----------------------------
function Mixto({ total, procesando, onVolver, onListo }: { total: number; procesando: boolean; onVolver: () => void; onListo: (pagos: PagoVenta[], clienteFiadoId?: string | null) => void }) {
  const [pagos, setPagos] = useState<PagoVenta[]>([]);
  const [clienteFiado, setClienteFiado] = useState<ClienteFiado | null>(null);
  const [monto, setMonto] = useState(0);
  const [eligiendoCliente, setEligiendoCliente] = useState(false);

  const cubierto = pagos.reduce((s, p) => s + p.monto, 0);
  const falta = Math.max(0, total - cubierto);

  const agregar = (metodo: PagoVenta['metodo'], detalle?: string) => {
    const m = monto > 0 ? monto : falta;
    if (m <= 0) return;
    if (metodo === 'fiado' && !clienteFiado) {
      setEligiendoCliente(true);
      return;
    }
    setPagos((p) => [...p, { metodo, monto: m, detalle }]);
    setMonto(0);
  };

  if (eligiendoCliente) {
    return (
      <SelectorCliente
        titulo="¿A quién le fía esa parte?"
        onVolver={() => setEligiendoCliente(false)}
        onElegir={(cli) => {
          setClienteFiado(cli);
          setEligiendoCliente(false);
          const m = monto > 0 ? monto : falta;
          if (m > 0) {
            setPagos((p) => [...p, { metodo: 'fiado', monto: m }]);
            setMonto(0);
          }
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-2xl font-bold">Pago mixto</h2>

      {pagos.length > 0 && (
        <div className="tarjeta divide-y divide-gray-100 overflow-hidden">
          {pagos.map((p, i) => (
            <div key={i} className="flex items-center gap-2 px-4 py-2">
              <span className="flex-1 text-lg">
                {p.metodo === 'efectivo' ? '💵 Efectivo' : p.metodo === 'qr' ? '📲 Nequi / QR' : '📒 Fiado'}
                {clienteFiado && p.metodo === 'fiado' ? ` (${clienteFiado.nombre})` : ''}
              </span>
              <span className="text-lg font-bold tabular-nums">{pesos(p.monto)}</span>
              <button onClick={() => setPagos((arr) => arr.filter((_, idx) => idx !== i))} className="btn-rojo h-14 w-14 !px-0" aria-label="Quitar este pago">
                🗑
              </button>
            </div>
          ))}
        </div>
      )}

      <div className={`tarjeta px-4 py-3 text-center ${falta > 0 ? '' : 'border-2 border-verde'}`}>
        <span className="text-base text-gray-500">{falta > 0 ? 'Falta' : 'Cubierto'}</span>
        <div className={`text-cifra font-extrabold leading-none tabular-nums ${falta > 0 ? 'text-rojo' : 'text-verde'}`}>
          {pesos(falta)}
        </div>
      </div>

      <TecladoNumerico valorInicial={0} comoPesos onCambio={setMonto} />
      <p className="text-center text-sm text-gray-500">
        Escriba el monto y elija el medio. Si lo deja en blanco, usa lo que falta.
      </p>

      <div className="grid grid-cols-3 gap-2">
        <button onClick={() => agregar('efectivo')} className="btn-gris min-h-toque flex-col text-base">
          💵 Efectivo
        </button>
        <button onClick={() => agregar('qr', 'Nequi')} className="btn-gris min-h-toque flex-col text-base">
          📲 Nequi
        </button>
        <button onClick={() => agregar('fiado')} className="btn-gris min-h-toque flex-col text-base">
          📒 Fiar
        </button>
      </div>

      <button
        onClick={() => onListo(pagos, clienteFiado?.id ?? null)}
        disabled={falta > 0 || pagos.length === 0 || procesando}
        className="btn-principal disabled:opacity-40"
      >
        {procesando ? 'Registrando…' : '✓ Listo'}
      </button>
      <button onClick={onVolver} className="btn-gris w-full">
        ← Volver
      </button>
    </div>
  );
}

// ----------------------------- FINALIZADA -----------------------------
function Finalizada({ venta, onTerminar }: { venta: Venta; onTerminar: () => void }) {
  const [hoja, setHoja] = useState(false);
  const [cufe, setCufe] = useState('');
  const [qrCufe, setQrCufe] = useState('');

  const abrirComprobante = async () => {
    setHoja(true);
    const doc = await comprobantePara(venta);
    setCufe(doc.cufe);
    try {
      setQrCufe(await QRCode.toDataURL(doc.cufe, { width: 240, margin: 1 }));
    } catch {
      /* ignore */
    }
  };

  const notaCompartir = `Comprobante TiendAPP — Venta ${pesos(venta.total)}. CUFE: ${cufe}`;
  const compartir = async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Comprobante', text: notaCompartir });
    } catch {
      /* cancelado */
    }
  };

  return (
    <Layout titulo="Cobrar" nav={false}>
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <span className="text-7xl">✅</span>
        <h2 className="text-cifra font-extrabold text-verde">¡Venta registrada!</h2>
        <p className="text-2xl font-bold tabular-nums">{pesos(venta.total)}</p>

        <button onClick={abrirComprobante} className="btn-azul w-full">
          🧾 Mandar comprobante
        </button>
        <button onClick={onTerminar} className="btn-principal">
          ✓ Terminar
        </button>
      </div>

      <HojaInferior abierto={hoja} onCerrar={() => setHoja(false)} titulo="Comprobante (DEE)">
        <div className="flex flex-col items-center gap-3">
          <p className="text-lg font-bold">{pesos(venta.total)}</p>
          {qrCufe ? <img src={qrCufe} alt="QR del comprobante" width={220} height={220} /> : <Cargando texto="Generando…" />}
          <p className="break-all rounded-xl2 bg-white px-3 py-2 text-center text-xs text-gray-500">CUFE: {cufe || '…'}</p>
          <button onClick={compartir} className="btn-principal">
            📤 Compartir comprobante
          </button>
        </div>
      </HojaInferior>
    </Layout>
  );
}
