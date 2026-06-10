import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { Avatar, Cargando, HojaInferior, Vacio } from '../../ui/comunes';
import { TecladoNumerico } from '../../ui/TecladoNumerico';
import { BotonVoz } from '../../ui/BotonVoz';
import { useApp } from '../../state/AppContext';
import {
  getCliente,
  abonar,
  fiar,
  ajustarSaldo,
  movimientosCliente,
  setTelefonoCliente,
  deshacerMovimiento,
} from '../../db/fiado';
import { waLink, telLink } from '../../db/proveedores';
import { pesos, fechaCorta, horaCorta } from '../../lib/format';
import type { ClienteFiado, MovimientoFiado, MetodoPago } from '../../types';

type Hoja = null | 'abono' | 'fie' | 'ajuste' | 'mensaje';

export default function FichaCliente() {
  const { id = '' } = useParams();
  const { tienda, mostrarFranja } = useApp();

  const [cliente, setCliente] = useState<ClienteFiado | null | undefined>(undefined);
  const [movs, setMovs] = useState<MovimientoFiado[]>([]);
  const [hoja, setHoja] = useState<Hoja>(null);

  // Estado del abono
  const [montoAbono, setMontoAbono] = useState(0);
  const [metodoAbono, setMetodoAbono] = useState<MetodoPago>('efectivo');
  // Estado del fié
  const [montoFie, setMontoFie] = useState(0);
  // Estado del ajuste
  const [nuevoSaldo, setNuevoSaldo] = useState(0);
  // Estado del mensaje
  const [telInput, setTelInput] = useState('');
  const [textoMensaje, setTextoMensaje] = useState('');

  async function recargar() {
    const c = await getCliente(id);
    setCliente(c ?? null);
    setMovs(await movimientosCliente(id));
  }

  useEffect(() => {
    recargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  function cerrar() {
    setHoja(null);
    setMontoAbono(0);
    setMontoFie(0);
    setNuevoSaldo(0);
  }

  async function confirmarAbono(monto: number) {
    if (!cliente || monto <= 0) return;
    // Foto del estado previo para que "Deshacer" restaure tal cual, sin
    // crear un movimiento inverso fantasma (F-03).
    const snap = {
      saldo: cliente.saldo,
      ultimaActividad: cliente.ultimaActividad,
      deudaDesde: cliente.deudaDesde ?? null,
    };
    const clienteId = cliente.id;
    const nombre = cliente.nombre;
    const mov = await abonar(clienteId, monto, metodoAbono);
    cerrar();
    await recargar();
    mostrarFranja(`Le abonó ${pesos(monto)} a ${nombre}`, async () => {
      if (mov) await deshacerMovimiento(mov.id, clienteId, snap);
      await recargar();
    });
  }

  async function confirmarFie() {
    if (!cliente || montoFie <= 0) return;
    const monto = montoFie;
    const snap = {
      saldo: cliente.saldo,
      ultimaActividad: cliente.ultimaActividad,
      deudaDesde: cliente.deudaDesde ?? null,
    };
    const clienteId = cliente.id;
    const nombre = cliente.nombre;
    const mov = await fiar(clienteId, monto);
    cerrar();
    await recargar();
    mostrarFranja(`Le fió ${pesos(monto)} a ${nombre}`, async () => {
      if (mov) await deshacerMovimiento(mov.id, clienteId, snap);
      await recargar();
    });
  }

  async function confirmarAjuste(motivo: string) {
    if (!cliente) return;
    await ajustarSaldo(cliente.id, nuevoSaldo, motivo);
    cerrar();
    await recargar();
  }

  function abrirMensaje() {
    if (!cliente) return;
    setTelInput(cliente.telefono ?? '');
    const saludo = `Don/Doña ${cliente.nombre}, recuerde que le quedó pendiente ${pesos(cliente.saldo)} de la tienda ${tienda?.nombre ?? ''}. Avíseme cuando pueda pasar. Gracias.`;
    setTextoMensaje(saludo);
    setHoja('mensaje');
  }

  async function enviarMensaje() {
    if (!cliente) return;
    const tel = telInput.trim();
    if (!tel) return;
    if (tel !== (cliente.telefono ?? '')) {
      await setTelefonoCliente(cliente.id, tel);
      await recargar();
    }
    window.open(waLink(tel, textoMensaje), '_blank');
    cerrar();
  }

  if (cliente === undefined) {
    return (
      <Layout titulo="Cliente" atras>
        <Cargando texto="Abriendo la ficha…" />
      </Layout>
    );
  }
  if (cliente === null) {
    return (
      <Layout titulo="Cliente" atras>
        <Vacio icono="🔎" texto="No encontramos a este cliente." />
      </Layout>
    );
  }

  const c = cliente;

  return (
    <Layout titulo={c.nombre} atras>
      {/* Saldo */}
      <div className="tarjeta mb-4 flex items-center gap-3 p-4">
        <Avatar nombre={c.nombre} foto={c.foto} size={64} />
        <div className="flex-1">
          <p className="text-lg text-gray-500">Le debe</p>
          <p className="text-cifra-xl font-bold text-marca-700 tabular-nums">{pesos(c.saldo)}</p>
        </div>
      </div>

      {/* Contacto rápido (solo si tiene teléfono) */}
      {c.telefono && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <a
            href={waLink(c.telefono, '')}
            target="_blank"
            rel="noreferrer"
            className="btn-verde min-h-toque text-xl"
          >
            💬 WhatsApp
          </a>
          <a href={telLink(c.telefono)} className="btn-azul min-h-toque text-xl">
            📞 Llamar
          </a>
        </div>
      )}

      {/* Acciones principales */}
      <div className="mb-3 grid grid-cols-2 gap-3">
        <button
          onClick={() => {
            setMetodoAbono('efectivo');
            setMontoAbono(0);
            setHoja('abono');
          }}
          className="btn-verde min-h-[80px] text-2xl"
        >
          💵 Le abonó
        </button>
        <button
          onClick={() => {
            setMontoFie(0);
            setHoja('fie');
          }}
          className="btn-azul min-h-[80px] text-2xl"
        >
          ➕ Le fié más
        </button>
      </div>

      {/* Acciones secundarias */}
      <div className="mb-4 grid grid-cols-1 gap-2">
        <button onClick={abrirMensaje} className="btn-gris min-h-toque text-xl">
          💬 Mandarle un mensaje
        </button>
        <button
          onClick={() => {
            setNuevoSaldo(c.saldo);
            setHoja('ajuste');
          }}
          className="btn-gris min-h-toque text-lg"
        >
          ⚖️ Ajustar saldo (déjelo en cerrado)
        </button>
      </div>

      {/* Historial */}
      <h2 className="mb-2 text-xl font-bold">Movimientos</h2>
      {movs.length === 0 ? (
        <Vacio icono="🗒️" texto="Todavía no hay movimientos." />
      ) : (
        <ul className="flex flex-col gap-2">
          {movs.map((m) => (
            <li key={m.id} className="tarjeta flex items-center justify-between gap-3 p-3">
              <div>
                <p className="text-lg font-bold">
                  {m.tipo === 'fiado' ? 'Le fió' : m.tipo === 'abono' ? 'Le abonó' : 'Ajuste de saldo'}
                  {m.tipo === 'abono' && m.metodo ? ` · ${m.metodo === 'efectivo' ? 'Efectivo' : 'Nequi/QR'}` : ''}
                  {m.tipo === 'ajuste' && m.motivo ? ` · ${m.motivo}` : ''}
                </p>
                <p className="text-base text-gray-500">
                  {fechaCorta(m.creadoEn)} · {horaCorta(m.creadoEn)}
                </p>
              </div>
              <span
                className={`text-2xl font-bold tabular-nums ${m.monto > 0 ? 'text-rojo' : m.monto < 0 ? 'text-verde' : 'text-tinta'}`}
              >
                {m.monto > 0 ? '+' : ''}
                {pesos(m.monto)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {/* Hoja: Le abonó */}
      <HojaInferior abierto={hoja === 'abono'} onCerrar={cerrar} titulo={`¿Cuánto le abonó ${c.nombre}?`}>
        <div className="mb-3 grid grid-cols-2 gap-2">
          {c.saldo > 0 && (
            <button
              onClick={() => confirmarAbono(c.saldo)}
              className="btn-verde col-span-2 min-h-toque text-xl"
            >
              ✅ Pago todo ({pesos(c.saldo)})
            </button>
          )}
          {[10000, 20000, 50000].map((v) => (
            <button key={v} onClick={() => confirmarAbono(v)} className="btn-gris min-h-toque text-xl">
              {pesos(v)}
            </button>
          ))}
        </div>

        <p className="mb-2 font-bold">¿Cómo le pagó?</p>
        <div className="mb-3 grid grid-cols-2 gap-2">
          <button
            onClick={() => setMetodoAbono('efectivo')}
            className={`min-h-toque text-lg ${metodoAbono === 'efectivo' ? 'btn-azul' : 'btn-gris'}`}
          >
            💵 Efectivo
          </button>
          <button
            onClick={() => setMetodoAbono('qr')}
            className={`min-h-toque text-lg ${metodoAbono === 'qr' ? 'btn-azul' : 'btn-gris'}`}
          >
            📲 Nequi
          </button>
        </div>

        <p className="mb-2 font-bold">…o escriba otro monto</p>
        <TecladoNumerico valorInicial={0} onCambio={setMontoAbono} />
        <button
          onClick={() => confirmarAbono(montoAbono)}
          disabled={montoAbono <= 0}
          className="btn-principal mt-3 disabled:opacity-40"
        >
          ✅ Registrar abono {montoAbono > 0 ? `(${pesos(montoAbono)})` : ''}
        </button>
      </HojaInferior>

      {/* Hoja: Le fié más */}
      <HojaInferior abierto={hoja === 'fie'} onCerrar={cerrar} titulo={`¿Cuánto le fió a ${c.nombre}?`}>
        <TecladoNumerico valorInicial={0} onCambio={setMontoFie} />
        <button
          onClick={confirmarFie}
          disabled={montoFie <= 0}
          className="btn-principal mt-3 disabled:opacity-40"
        >
          ➕ Le fié {montoFie > 0 ? `(${pesos(montoFie)})` : ''}
        </button>
      </HojaInferior>

      {/* Hoja: Ajustar saldo */}
      <HojaInferior abierto={hoja === 'ajuste'} onCerrar={cerrar} titulo="Ajustar saldo">
        <p className="mb-2 text-lg text-gray-600">Escriba en cuánto quiere dejar la deuda:</p>
        <TecladoNumerico valorInicial={c.saldo} modoReemplazo onCambio={setNuevoSaldo} />
        <p className="mb-2 mt-4 font-bold">¿Por qué lo ajusta?</p>
        <div className="grid grid-cols-1 gap-2">
          <button onClick={() => confirmarAjuste('descuento')} className="btn-gris min-h-toque text-xl">
            🎁 Descuento
          </button>
          <button onClick={() => confirmarAjuste('corrección de error')} className="btn-gris min-h-toque text-xl">
            ✏️ Corrección de error
          </button>
          <button onClick={() => confirmarAjuste('otro')} className="btn-gris min-h-toque text-xl">
            ❔ Otro
          </button>
        </div>
      </HojaInferior>

      {/* Hoja: Mandarle un mensaje */}
      <HojaInferior abierto={hoja === 'mensaje'} onCerrar={cerrar} titulo="Mandarle un mensaje">
        {!cliente.telefono && (
          <>
            <p className="mb-2 text-lg text-gray-600">No tenemos su teléfono. Escríbalo:</p>
            <input
              className="input-grande mb-3"
              type="tel"
              inputMode="tel"
              placeholder="Ej: 3001234567"
              value={telInput}
              onChange={(e) => setTelInput(e.target.value)}
            />
          </>
        )}
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="font-bold">Mensaje (puede editarlo):</p>
          <BotonVoz etiqueta="Dictar el mensaje" onTexto={(t) => setTextoMensaje(t)} />
        </div>
        <textarea
          className="input-grande mb-3 min-h-[140px]"
          value={textoMensaje}
          onChange={(e) => setTextoMensaje(e.target.value)}
        />
        <button
          onClick={enviarMensaje}
          disabled={!telInput.trim()}
          className="btn-principal disabled:opacity-40"
        >
          💬 Abrir WhatsApp
        </button>
        <p className="mt-2 text-center text-base text-gray-500">Usted decide cuándo enviarlo. Nunca se manda solo.</p>
      </HojaInferior>
    </Layout>
  );
}
