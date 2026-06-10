// ============================================================
// loDeSiempre.ts — "Lo de siempre": repetir de un toque la última venta
// o la canasta habitual de un cliente frecuente.
// ============================================================
import { db } from './schema';
import { claveDia } from '../lib/format';
import type { ItemCanasta, Venta } from '../types';

/** Última venta real (no prueba, no anulada). */
export async function ultimaVenta(): Promise<Venta | undefined> {
  return db.ventas.orderBy('creadaEn').reverse().filter((v) => !v.esPrueba && !v.anulada).first();
}

/** Ítems de la última venta, listos para volver a poner en la canasta. */
export async function ultimaCanasta(): Promise<ItemCanasta[] | null> {
  const v = await ultimaVenta();
  if (!v || !v.items.length) return null;
  return v.items.map((i) => ({ ...i, cantidad: i.cantidad }));
}

/**
 * Canasta habitual de un cliente de fiado: los ítems más frecuentes de sus
 * últimas compras fiadas. Si no hay datos, devuelve null.
 */
export async function canastaHabitual(clienteFiadoId: string): Promise<ItemCanasta[] | null> {
  const ventas = (await db.ventas.where('clienteFiadoId').equals(clienteFiadoId).toArray())
    .filter((v) => !v.esPrueba && !v.anulada)
    .sort((a, b) => b.creadaEn - a.creadaEn)
    .slice(0, 10);
  if (!ventas.length) return null;
  const conteo = new Map<string, { item: ItemCanasta; veces: number }>();
  for (const v of ventas) {
    for (const it of v.items) {
      const k = it.nombre.toLowerCase();
      const e = conteo.get(k);
      if (e) e.veces += 1;
      else conteo.set(k, { item: it, veces: 1 });
    }
  }
  const top = Array.from(conteo.values())
    .sort((a, b) => b.veces - a.veces)
    .slice(0, 6)
    .map((e) => ({ ...e.item, cantidad: 1 }));
  return top.length ? top : null;
}

/** ¿Hay alguna venta hoy? (para sugerir "Lo de siempre" al abrir). */
export async function huboVentaHoy(): Promise<boolean> {
  const hoy = claveDia();
  const n = await db.ventas.where('diaClave').equals(hoy).filter((v) => !v.esPrueba && !v.anulada).count();
  return n > 0;
}
