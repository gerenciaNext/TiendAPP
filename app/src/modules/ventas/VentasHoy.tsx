import { useCallback, useEffect, useState } from 'react';
import { Layout } from '../../ui/Layout';
import { HojaInferior, Vacio, Cargando } from '../../ui/comunes';
import { ventasDelDia, anularVenta } from '../../db/ventas';
import { pesos, horaCorta } from '../../lib/format';
import { bipExito } from '../../lib/sonido';
import type { Venta } from '../../types';

const MOTIVOS = ['Error de digitación', 'Cliente devolvió', 'Otro'];

function resumenItems(v: Venta): string {
  const piezas = v.items.map((i) => `${i.cantidad}× ${i.nombre}`);
  const texto = piezas.join(', ');
  return texto.length > 60 ? texto.slice(0, 57) + '…' : texto;
}

export default function VentasHoy() {
  const [ventas, setVentas] = useState<Venta[] | null>(null);
  const [detalle, setDetalle] = useState<Venta | null>(null);

  const cargar = useCallback(async () => {
    setVentas(await ventasDelDia());
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const totalDia = (ventas ?? [])
    .filter((v) => !v.anulada)
    .reduce((s, v) => s + v.total, 0);

  const anular = async (id: string, motivo: string) => {
    await anularVenta(id, motivo);
    bipExito();
    setDetalle(null);
    await cargar();
  };

  return (
    <Layout titulo="Ventas de hoy" atras>
      <div className="flex flex-col gap-3 pb-4">
        <div className="tarjeta flex flex-col items-center gap-1 px-4 py-6">
          <span className="text-base font-semibold text-gray-500">Total vendido hoy</span>
          <span className="text-cifra-xl font-extrabold leading-none tabular-nums">{pesos(totalDia)}</span>
          {ventas && <span className="text-sm text-gray-500">{ventas.filter((v) => !v.anulada).length} ventas</span>}
        </div>

        {ventas === null ? (
          <Cargando texto="Cargando ventas…" />
        ) : ventas.length === 0 ? (
          <Vacio icono="🧾" texto="Todavía no hay ventas hoy. ¡Ánimo!" />
        ) : (
          <div className="flex flex-col gap-2">
            {ventas.map((v) => (
              <button
                key={v.id}
                onClick={() => setDetalle(v)}
                className={`tarjeta flex items-center gap-3 px-4 py-3 text-left active:scale-[0.99] ${v.anulada ? 'opacity-60' : ''}`}
              >
                <span className="text-lg font-bold tabular-nums text-gray-500">{horaCorta(v.creadaEn)}</span>
                <span className={`flex-1 truncate text-base ${v.anulada ? 'text-gray-500 line-through' : ''}`}>
                  {resumenItems(v)}
                </span>
                <span className={`text-lg font-extrabold tabular-nums ${v.anulada ? 'text-gray-500 line-through' : 'text-marca-600'}`}>
                  {pesos(v.total)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <HojaInferior abierto={!!detalle} onCerrar={() => setDetalle(null)} titulo={detalle ? `Venta ${horaCorta(detalle.creadaEn)}` : undefined}>
        {detalle && (
          <div className="flex flex-col gap-3">
            {detalle.anulada && (
              <div className="rounded-xl2 bg-rojo/10 px-4 py-2 text-base font-semibold text-rojo">
                Anulada — {detalle.motivoAnulacion}
              </div>
            )}
            <div className="tarjeta divide-y divide-gray-100 overflow-hidden">
              {detalle.items.map((it, i) => (
                <div key={i} className="flex items-center gap-2 px-4 py-2">
                  <span className="w-8 text-center text-lg font-bold tabular-nums">{it.cantidad}×</span>
                  <span className="flex-1 text-lg">{it.nombre}</span>
                  <span className="text-lg font-bold tabular-nums">{pesos(it.precioUnit * it.cantidad)}</span>
                </div>
              ))}
            </div>
            {detalle.descuento > 0 && (
              <div className="flex justify-between px-2 text-base text-gray-500">
                <span>Descuento</span>
                <span>−{pesos(detalle.descuento)}</span>
              </div>
            )}
            <div className="flex justify-between px-2 text-2xl font-extrabold">
              <span>Total</span>
              <span className="tabular-nums">{pesos(detalle.total)}</span>
            </div>

            {!detalle.anulada && (
              <div className="flex flex-col gap-2">
                <p className="text-base font-semibold">Anular esta venta — ¿por qué?</p>
                {MOTIVOS.map((m) => (
                  <button key={m} onClick={() => anular(detalle.id, m)} className="btn-rojo min-h-toque text-lg">
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </HojaInferior>
    </Layout>
  );
}
