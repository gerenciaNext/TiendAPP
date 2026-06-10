// ============================================================
// VerificarComprobante — Verificador de comprobantes Nequi/Daviplata
// (RF-PAG-03, REAL con GCP Vision). Toma foto del comprobante, extrae
// monto/fecha/billetera y avisa si NO coincide o parece alterado.
// Si GCP no está disponible, lo dice con calma (no bloquea el cobro).
// ============================================================
import { useState } from 'react';
import { CamaraEnVivo } from '../../ui/CamaraEnVivo';
import { ocrComprobante, type ResultadoComprobante } from '../../api';
import { sumarImpacto } from '../../db/impacto';
import { pesos } from '../../lib/format';
import { bipExito, bipError } from '../../lib/sonido';

export function VerificarComprobante({ montoEsperado }: { montoEsperado: number }) {
  const [procesando, setProcesando] = useState(false);
  const [res, setRes] = useState<ResultadoComprobante | null>(null);

  const procesar = async (dataUrl: string) => {
    setProcesando(true);
    setRes(null);
    try {
      const r = await ocrComprobante(dataUrl, montoEsperado);
      setRes(r);
      if (r.disponible) {
        await sumarImpacto('comprobantes');
        r.verdicto === 'verificado' ? bipExito() : bipError();
      }
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-base text-gray-600">
        ¿Le mandaron un comprobante? Tómele una foto y la app le dice si el pago coincide.
      </p>
      <CamaraEnVivo etiqueta="Verificar comprobante" onFoto={procesar} procesando={procesando} />

      {res && !res.disponible && (
        <div className="rounded-xl2 border-2 border-amarillo-borde bg-amarillo-franja px-4 py-3 text-base font-semibold text-tinta">
          No pude verificar en línea ahora. Revise el comprobante usted mismo.
        </div>
      )}

      {res && res.disponible && (
        <div
          className={`rounded-xl2 border-2 px-4 py-4 ${
            res.verdicto === 'verificado' ? 'border-verde bg-green-50' : 'border-rojo bg-red-50'
          }`}
        >
          <p className={`text-xl font-extrabold ${res.verdicto === 'verificado' ? 'text-verde' : 'text-rojo'}`}>
            {res.verdicto === 'verificado' ? '✅ Pago verificado' : '⚠️ Atención: este comprobante no coincide'}
          </p>
          <ul className="mt-2 space-y-1 text-base text-tinta">
            {res.monto != null && (
              <li>
                Monto detectado: <b className="tabular-nums">{pesos(res.monto)}</b>
                {res.coincideMonto === false && <span className="text-rojo"> (no coincide con {pesos(montoEsperado)})</span>}
              </li>
            )}
            {res.billetera && <li>Billetera: <b className="capitalize">{res.billetera}</b></li>}
            {res.fecha && <li>Fecha: {res.fecha}</li>}
          </ul>
          {!!res.señales?.length && (
            <ul className="mt-2 list-disc pl-5 text-sm text-rojo">
              {res.señales.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
