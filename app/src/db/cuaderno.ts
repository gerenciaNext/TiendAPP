// ============================================================
// cuaderno.ts — Importa el cuaderno viejo de fiado (papel) a clientes
// de crédito con su saldo inicial. Alimenta el flujo OCR (RF-FIA-06).
// ============================================================
import { crearCliente, fiar } from './fiado';
import type { ClienteFiado } from '../types';

export interface FilaCuaderno {
  nombre: string;
  monto: number;
}

/**
 * Crea clientes de fiado y registra su deuda inicial a partir de filas
 * confirmadas por el tendero (provenientes del OCR del cuaderno).
 * @returns los clientes creados.
 */
export async function importarDelCuaderno(filas: FilaCuaderno[]): Promise<ClienteFiado[]> {
  const creados: ClienteFiado[] = [];
  for (const f of filas) {
    const nombre = (f.nombre || '').trim() || 'Cliente';
    const monto = Math.max(0, Math.round(f.monto || 0));
    const cliente = await crearCliente(nombre);
    if (monto > 0) await fiar(cliente.id, monto);
    creados.push({ ...cliente, saldo: monto });
  }
  return creados;
}
