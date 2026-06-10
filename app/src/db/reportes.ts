import { db } from './schema';
import { uid } from '../lib/id';
import { claveDia } from '../lib/format';
import { encolar } from './sync';
import type { Venta, CierreCaja } from '../types';

export interface ResumenDia {
  dia: string;
  total: number;
  numVentas: number;
  porMetodo: Record<string, number>;
  fiadoDado: number;
  abonosRecibidos: number;
  abonosEfectivo: number; // abonos recibidos en efectivo (entran a la caja)
  abonosQr: number; // abonos recibidos por Nequi/QR (no entran a la caja física)
}

function diaDe(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return claveDia(d);
}

export async function resumenDelDia(dia = claveDia()): Promise<ResumenDia> {
  const ventas = (await db.ventas.where('diaClave').equals(dia).toArray()).filter((v) => !v.esPrueba && !v.anulada);
  const porMetodo: Record<string, number> = {};
  let total = 0;
  let fiadoDado = 0;
  for (const v of ventas) {
    total += v.total;
    for (const p of v.pagos) {
      porMetodo[p.metodo] = (porMetodo[p.metodo] ?? 0) + p.monto;
      if (p.metodo === 'fiado') fiadoDado += p.monto;
    }
  }
  const movs = (await db.movFiado.where('tipo').equals('abono').toArray()).filter(
    (m) => claveDia(m.creadoEn) === dia,
  );
  let abonosEfectivo = 0;
  let abonosQr = 0;
  for (const m of movs) {
    const valor = Math.abs(m.monto);
    // Los abonos sin método registrado se asumen en efectivo (compatibilidad).
    if (m.metodo === 'qr') abonosQr += valor;
    else abonosEfectivo += valor;
  }
  const abonosRecibidos = abonosEfectivo + abonosQr;
  return { dia, total, numVentas: ventas.length, porMetodo, fiadoDado, abonosRecibidos, abonosEfectivo, abonosQr };
}

export async function totalDia(offset: number): Promise<number> {
  const r = await resumenDelDia(diaDe(offset));
  return r.total;
}

// Top productos por unidades (cifras absolutas, RF-REP-02).
export async function topProductos(dias = 1, limite = 10): Promise<{ nombre: string; unidades: number }[]> {
  const desde = Date.now() - dias * 24 * 3600 * 1000;
  const ventas = (await db.ventas.where('creadaEn').above(desde).toArray()).filter((v) => !v.esPrueba && !v.anulada);
  const conteo = new Map<string, number>();
  for (const v of ventas) {
    for (const it of v.items) {
      conteo.set(it.nombre, (conteo.get(it.nombre) ?? 0) + it.cantidad);
    }
  }
  return Array.from(conteo.entries())
    .map(([nombre, unidades]) => ({ nombre, unidades }))
    .sort((a, b) => b.unidades - a.unidades)
    .slice(0, limite);
}

export interface ComparativoSemana {
  estaSemana: number;
  semanaPasada: number;
}
export async function comparativoSemanal(): Promise<ComparativoSemana> {
  const ahora = Date.now();
  const semana = 7 * 24 * 3600 * 1000;
  const ventas = (await db.ventas.where('creadaEn').above(ahora - 2 * semana).toArray()).filter(
    (v) => !v.esPrueba && !v.anulada,
  );
  let estaSemana = 0;
  let semanaPasada = 0;
  for (const v of ventas) {
    if (v.creadaEn > ahora - semana) estaSemana += v.total;
    else semanaPasada += v.total;
  }
  return { estaSemana, semanaPasada };
}

// Cierre de caja con cuadre (tolerancia $1.000) — RF-PAG-06.
export async function cerrarCaja(efectivoContado?: number): Promise<CierreCaja> {
  const r = await resumenDelDia();
  // El efectivo esperado en caja = ventas en efectivo + abonos a fiado en
  // efectivo. Antes solo contaba las ventas, así que los abonos en efectivo
  // aparecían como un falso "Sobró" en el cuadre (F-02).
  const efectivoEsperado = (r.porMetodo['efectivo'] ?? 0) + r.abonosEfectivo;
  let diferencia: number | undefined;
  if (efectivoContado != null) {
    diferencia = efectivoContado - efectivoEsperado;
    if (Math.abs(diferencia) <= 1000) diferencia = 0; // tolerancia absorbida
  }
  const cierre: CierreCaja = {
    id: uid(),
    diaClave: r.dia,
    totalVendido: r.total,
    porMetodo: r.porMetodo,
    efectivoContado,
    diferencia,
    creadoEn: Date.now(),
  };
  await db.cierres.put(cierre);
  await encolar('cierre', cierre);
  return cierre;
}

export async function ultimoCierre(dia = claveDia()): Promise<CierreCaja | undefined> {
  return db.cierres.where('diaClave').equals(dia).last();
}

// Texto para "Que me lo lea" (TTS es-CO).
export function textoResumenVoz(r: ResumenDia, ayer: number): string {
  const cop = (n: number) => '$' + Math.round(n).toLocaleString('es-CO');
  let txt = `Hoy vendió ${cop(r.total)} en ${r.numVentas} ventas. `;
  txt += `En efectivo ${cop(r.porMetodo['efectivo'] ?? 0)}. `;
  if ((r.porMetodo['qr'] ?? 0) > 0) txt += `Por Nequi o QR ${cop(r.porMetodo['qr'])}. `;
  if (r.fiadoDado > 0) txt += `Fió ${cop(r.fiadoDado)}. `;
  if (ayer > 0) {
    txt += r.total >= ayer ? `Ayer vendió ${cop(ayer)}. Hoy ha vendido más.` : `Ayer vendió ${cop(ayer)}. Hoy va un poco menos.`;
  }
  return txt;
}
