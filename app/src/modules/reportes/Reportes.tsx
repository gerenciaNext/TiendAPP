import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { Cargando } from '../../ui/comunes';
import {
  resumenDelDia,
  totalDia,
  topProductos,
  comparativoSemanal,
  textoResumenVoz,
  type ResumenDia,
  type ComparativoSemana,
} from '../../db/reportes';
import { calcularImpacto, type Impacto } from '../../db/impacto';
import { predecirReabastecimiento, type PrediccionReabastecimiento } from '../../db/prediccion';
import { pesos } from '../../lib/format';
import { leer, detenerLectura } from '../../lib/voz';

export default function Reportes() {
  const nav = useNavigate();
  const [resumen, setResumen] = useState<ResumenDia | null>(null);
  const [ayer, setAyer] = useState(0);
  const [top, setTop] = useState<{ nombre: string; unidades: number }[]>([]);
  const [semana, setSemana] = useState<ComparativoSemana | null>(null);
  const [verTodo, setVerTodo] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [impacto, setImpacto] = useState<Impacto | null>(null);
  const [prediccion, setPrediccion] = useState<PrediccionReabastecimiento[]>([]);

  useEffect(() => {
    (async () => {
      setResumen(await resumenDelDia());
      setAyer(await totalDia(-1));
      setTop(await topProductos(1, 10));
      setSemana(await comparativoSemanal());
      setImpacto(await calcularImpacto());
      setPrediccion(await predecirReabastecimiento(7));
    })();
    return () => detenerLectura();
  }, []);

  function leerResumen() {
    if (!resumen) return;
    leer(textoResumenVoz(resumen, ayer));
    setLeyendo(true);
  }
  function detener() {
    detenerLectura();
    setLeyendo(false);
  }

  if (!resumen) {
    return (
      <Layout titulo="Resumen del día">
        <Cargando texto="Sacando las cuentas…" />
      </Layout>
    );
  }

  const efectivo = resumen.porMetodo['efectivo'] ?? 0;
  const qr = resumen.porMetodo['qr'] ?? 0;
  const topVisible = verTodo ? top : top.slice(0, 3);

  return (
    <Layout titulo="Resumen del día">
      {/* Tarjeta principal */}
      <div className="tarjeta mb-4 p-5 text-center">
        <p className="text-xl text-gray-600">Hoy vendió</p>
        <p className="text-cifra-xl font-bold text-verde tabular-nums">{pesos(resumen.total)}</p>
        <p className="text-xl text-gray-600">
          en {resumen.numVentas} {resumen.numVentas === 1 ? 'venta' : 'ventas'}
        </p>
      </div>

      {/* Que me lo lea */}
      <div className="mb-4 grid grid-cols-2 gap-2">
        <button onClick={leerResumen} className="btn-azul min-h-toque text-xl">
          🔊 Que me lo lea
        </button>
        <button onClick={detener} disabled={!leyendo} className="btn-gris min-h-toque text-xl disabled:opacity-40">
          ⏹️ Detener
        </button>
      </div>

      {/* Desglose por método */}
      <div className="tarjeta mb-4 p-4">
        <p className="mb-3 text-lg font-bold">¿Cómo le pagaron?</p>
        <ul className="flex flex-col gap-2 text-xl">
          <li className="flex justify-between">
            <span>💵 Efectivo</span>
            <span className="font-bold tabular-nums">{pesos(efectivo)}</span>
          </li>
          <li className="flex justify-between">
            <span>📲 Nequi / QR</span>
            <span className="font-bold tabular-nums">{pesos(qr)}</span>
          </li>
          <li className="flex justify-between">
            <span>📓 Fiado que dio</span>
            <span className="font-bold tabular-nums">{pesos(resumen.fiadoDado)}</span>
          </li>
          <li className="flex justify-between">
            <span>🤝 Abonos que recibió</span>
            <span className="font-bold tabular-nums">{pesos(resumen.abonosRecibidos)}</span>
          </li>
        </ul>
      </div>

      {/* Comparación con ayer */}
      {ayer > 0 && (
        <div className="tarjeta mb-4 p-4 text-lg">
          Ayer vendió <span className="font-bold tabular-nums">{pesos(ayer)}</span>.{' '}
          {resumen.total >= ayer ? (
            <span className="font-bold text-verde">Hoy ha vendido más. ¡Muy bien!</span>
          ) : (
            <span className="font-bold text-amarillo-texto">Hoy va un poquito menos.</span>
          )}
        </div>
      )}

      {/* Lo más vendido */}
      <div className="tarjeta mb-4 p-4">
        <p className="mb-3 text-lg font-bold">Lo más vendido</p>
        {top.length === 0 ? (
          <p className="text-gray-500">Todavía no hay ventas hoy.</p>
        ) : (
          <>
            <ul className="flex flex-col gap-2 text-xl">
              {topVisible.map((p) => (
                <li key={p.nombre} className="flex justify-between gap-3">
                  <span className="truncate">De {p.nombre} vendió</span>
                  <span className="font-bold tabular-nums">{p.unidades} hoy</span>
                </li>
              ))}
            </ul>
            {top.length > 3 && (
              <button onClick={() => setVerTodo((v) => !v)} className="btn-gris mt-3 min-h-toque w-full text-lg">
                {verTodo ? '▲ Ver menos' : '▼ Ver todo'}
              </button>
            )}
          </>
        )}
      </div>

      {/* Comparativo semanal */}
      {semana && (
        <div className="tarjeta mb-4 p-4 text-lg">
          Esta semana lleva <span className="font-bold tabular-nums">{pesos(semana.estaSemana)}</span>. La semana
          pasada llevaba <span className="font-bold tabular-nums">{pesos(semana.semanaPasada)}</span>.
        </div>
      )}

      {/* Predicción de reabastecimiento */}
      {prediccion.length > 0 && (
        <div className="tarjeta mb-4 border-2 border-marca-200 p-4">
          <p className="mb-2 text-lg font-bold">🔮 Se le va a acabar pronto</p>
          <ul className="flex flex-col gap-2">
            {prediccion.slice(0, 4).map((p) => (
              <li key={p.producto.id} className="flex items-center justify-between gap-2 text-lg">
                <span className="flex-1">{p.texto}</span>
                <button
                  onClick={() => nav('/pedir')}
                  className="chip bg-marca-100 text-marca-700"
                >
                  Pedir {p.sugeridoPedir}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Tarjeta de impacto (narrativa Ministerio) */}
      {impacto && (
        <div className="tarjeta mb-4 bg-marca-600 p-5 text-white">
          <p className="text-sm font-semibold uppercase tracking-wide text-white/70">Lo que TiendAPP hizo por usted</p>
          <p className="mt-1 text-2xl font-extrabold leading-tight">{impacto.titular}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <span className="chip bg-white/20">🧾 {impacto.ventasMes} ventas</span>
            <span className="chip bg-white/20">💵 {pesos(impacto.totalMes)}</span>
            {impacto.diasConCierre > 0 && (
              <span className="chip bg-white/20">✅ Cuadró {impacto.diasCuadrados}/{impacto.diasConCierre} días</span>
            )}
          </div>
        </div>
      )}

      {/* Cierre de caja */}
      <button onClick={() => nav('/cierre')} className="btn-principal mb-2">
        🔒 Cierre de caja
      </button>
    </Layout>
  );
}
