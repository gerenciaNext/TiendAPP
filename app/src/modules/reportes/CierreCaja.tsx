import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { Cargando } from '../../ui/comunes';
import { TecladoNumerico } from '../../ui/TecladoNumerico';
import { resumenDelDia, cerrarCaja, ultimoCierre, type ResumenDia } from '../../db/reportes';
import { pesos } from '../../lib/format';
import type { CierreCaja as CierreCajaTipo } from '../../types';

export default function CierreCaja() {
  const nav = useNavigate();
  const [resumen, setResumen] = useState<ResumenDia | null>(null);
  const [previo, setPrevio] = useState<CierreCajaTipo | undefined>(undefined);
  const [efectivoContado, setEfectivoContado] = useState(0);
  const [cierre, setCierre] = useState<CierreCajaTipo | null>(null);

  useEffect(() => {
    (async () => {
      setResumen(await resumenDelDia());
      setPrevio(await ultimoCierre());
    })();
  }, []);

  async function cerrar() {
    const r = await cerrarCaja(efectivoContado);
    setCierre(r);
    setPrevio(r);
  }

  if (!resumen) {
    return (
      <Layout titulo="Cierre de caja" atras>
        <Cargando texto="Preparando el cierre…" />
      </Layout>
    );
  }

  const ventasEfectivo = resumen.porMetodo['efectivo'] ?? 0;
  // El efectivo que debería haber en la caja incluye los abonos a fiado
  // recibidos en efectivo (F-02).
  const efectivoEsperado = ventasEfectivo + resumen.abonosEfectivo;
  const qr = resumen.porMetodo['qr'] ?? 0;

  return (
    <Layout titulo="Cierre de caja" atras>
      {/* Total del día */}
      <div className="tarjeta mb-4 p-5 text-center">
        <p className="text-xl text-gray-600">Hoy vendió</p>
        <p className="text-cifra-xl font-bold text-verde tabular-nums">{pesos(resumen.total)}</p>
      </div>

      {/* Desglose por método */}
      <div className="tarjeta mb-4 p-4">
        <p className="mb-3 text-lg font-bold">Desglose</p>
        <ul className="flex flex-col gap-2 text-xl">
          <li className="flex justify-between">
            <span>💵 Efectivo (ventas)</span>
            <span className="font-bold tabular-nums">{pesos(ventasEfectivo)}</span>
          </li>
          {resumen.abonosEfectivo > 0 && (
            <li className="flex justify-between">
              <span>🤝 Abonos recibidos (efectivo)</span>
              <span className="font-bold tabular-nums">{pesos(resumen.abonosEfectivo)}</span>
            </li>
          )}
          <li className="flex justify-between">
            <span>📲 Nequi / QR</span>
            <span className="font-bold tabular-nums">{pesos(qr)}</span>
          </li>
          <li className="flex justify-between">
            <span>📓 Fiado que dio</span>
            <span className="font-bold tabular-nums">{pesos(resumen.fiadoDado)}</span>
          </li>
        </ul>
      </div>

      {/* Cierre ya hecho hoy */}
      {previo && !cierre && (
        <div className="tarjeta mb-4 border-2 border-marca-100 p-4 text-lg">
          <p className="font-bold">Ya cerró la caja hoy.</p>
          {previo.efectivoContado != null && (
            <p className="mt-1">
              Contó <span className="font-bold tabular-nums">{pesos(previo.efectivoContado)}</span> en efectivo.
            </p>
          )}
          {previo.diferencia === 0 ? (
            <p className="mt-1 font-bold text-verde">La caja cuadró. ✅</p>
          ) : previo.diferencia != null ? (
            <p className="mt-1 font-bold text-amarillo-texto">
              {previo.diferencia > 0 ? 'Sobró ' : 'Faltó '}
              {pesos(Math.abs(previo.diferencia))}.
            </p>
          ) : null}
        </div>
      )}

      {/* Resultado del cierre recién hecho */}
      {cierre ? (
        <div className="tarjeta mb-4 p-5 text-center">
          {cierre.diferencia === 0 ? (
            <>
              <p className="text-cifra font-bold text-verde">¡La caja cuadró! ✅</p>
              <p className="mt-2 text-lg text-gray-600">Todo está en orden.</p>
            </>
          ) : (
            <>
              <p className="text-cifra font-bold text-amarillo-texto">
                {(cierre.diferencia ?? 0) > 0 ? 'Sobró ' : 'Faltó '}
                {pesos(Math.abs(cierre.diferencia ?? 0))}
              </p>
              <p className="mt-2 text-lg text-gray-600">
                Esperábamos {pesos(efectivoEsperado)} y usted contó {pesos(cierre.efectivoContado ?? 0)}.
              </p>
            </>
          )}
          <button onClick={() => nav('/ventas-hoy')} className="btn-azul mt-4 w-full min-h-toque text-xl">
            🧾 Ver las ventas de hoy
          </button>
        </div>
      ) : (
        <>
          {/* Conteo de efectivo */}
          <div className="tarjeta mb-4 p-4">
            <p className="mb-3 text-xl font-bold">¿Cuánto tiene en la caja?</p>
            <TecladoNumerico valorInicial={0} onCambio={setEfectivoContado} />
          </div>
          <button onClick={cerrar} className="btn-principal mb-2">
            🔒 Cerrar caja
          </button>
        </>
      )}
    </Layout>
  );
}
