// ============================================================
// prediccion.ts — Pronóstico honesto y simple de reabastecimiento.
// "El martes se le acaba la Coca-Cola." Se basa en la media móvil de
// ventas (ventas4sem) y el stock actual. Sin promesas mágicas.
// ============================================================
import { db } from './schema';
import type { ProductoTienda } from '../types';

export interface PrediccionReabastecimiento {
  producto: ProductoTienda;
  diasRestantes: number;
  /** Unidades sugeridas para pedir (≈ 2 semanas de venta). */
  sugeridoPedir: number;
  texto: string;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/**
 * Calcula qué productos se acaban pronto y cuánto pedir.
 * @param horizonteDias solo reporta lo que se acaba dentro de N días (def. 7).
 */
export async function predecirReabastecimiento(horizonteDias = 7): Promise<PrediccionReabastecimiento[]> {
  const productos = (await db.productos.filter((p) => p.activo).toArray());
  const out: PrediccionReabastecimiento[] = [];
  for (const p of productos) {
    const ventaDiaria = p.ventas4sem / 28; // media móvil 4 semanas → por día
    if (ventaDiaria <= 0) continue;
    const diasRestantes = Math.floor(p.stock / ventaDiaria);
    if (diasRestantes > horizonteDias) continue;
    const sugeridoPedir = Math.max(1, Math.ceil(ventaDiaria * 14));
    const cuando =
      diasRestantes <= 0 ? 'ya se le está acabando' :
      diasRestantes === 1 ? 'mañana se le acaba' :
      `el ${DIAS[(new Date().getDay() + diasRestantes) % 7]} se le acaba`;
    out.push({
      producto: p,
      diasRestantes,
      sugeridoPedir,
      texto: `${cuando} «${p.nombre}». ¿Le preparo el pedido?`,
    });
  }
  return out.sort((a, b) => a.diasRestantes - b.diasRestantes);
}
