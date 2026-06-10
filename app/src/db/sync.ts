import { db } from './schema';
import { apiFetch } from '../lib/api';
import { uid } from '../lib/id';
import type { OpSync } from '../types';

// Backoff exponencial: 1min, 5min, 15min, 1h, 6h (RF-BAK-02).
const BACKOFFS = [60_000, 300_000, 900_000, 3_600_000, 21_600_000];

// Una op que lleva más de este tiempo en 'enviando' se considera colgada
// (la app se cerró a mitad del envío) y se rescata a 'pendiente' (F-07).
const TIEMPO_COLGADO = 60_000;

export async function encolar(tipo: string, payload: unknown): Promise<void> {
  const op: OpSync = {
    id: uid(),
    tipo,
    payload,
    estado: 'pendiente',
    intentos: 0,
    proximoIntento: Date.now(),
    creadoEn: Date.now(),
  };
  await db.sync.add(op);
}

export async function pendientes(): Promise<number> {
  return db.sync.where('estado').anyOf('pendiente', 'error').count();
}

let corriendo = false;

export async function procesarCola(): Promise<{ enviados: number; pendientes: number }> {
  if (corriendo) return { enviados: 0, pendientes: await pendientes() };
  corriendo = true;
  let enviados = 0;
  try {
    const ahora = Date.now();

    // Rescate de ops colgadas: si una venta quedó en 'enviando' porque la app
    // se cerró a mitad del envío, la devolvemos a 'pendiente' para no perderla
    // (el servidor deduplica por op_id, así que reintentar es seguro) — F-07.
    const colgadas = await db.sync.where('estado').equals('enviando').toArray();
    for (const op of colgadas) {
      if (!op.enviandoDesde || ahora - op.enviandoDesde > TIEMPO_COLGADO) {
        await db.sync.update(op.id, { estado: 'pendiente' });
      }
    }

    const ops = await db.sync
      .where('estado')
      .anyOf('pendiente', 'error')
      .filter((o) => o.proximoIntento <= ahora)
      .toArray();

    for (const op of ops) {
      try {
        await db.sync.update(op.id, { estado: 'enviando', enviandoDesde: Date.now() });
        const r = await apiFetch('/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ opId: op.id, tipo: op.tipo, payload: op.payload }),
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json().catch(() => ({}) as any);
        // El servidor respondió, pero Postgres estaba caído: la op NO quedó
        // persistida en las tablas de dominio. La dejamos pendiente y la
        // reintentamos luego en vez de marcarla enviada (F-06).
        if (j && j.persistido === false) {
          const intentos = op.intentos + 1;
          const backoff = BACKOFFS[Math.min(intentos - 1, BACKOFFS.length - 1)];
          await db.sync.update(op.id, {
            estado: 'pendiente',
            intentos,
            proximoIntento: Date.now() + backoff,
            error: 'servidor sin base de datos',
          });
          continue;
        }
        await db.sync.update(op.id, { estado: 'enviado' });
        enviados++;
      } catch (e: any) {
        const intentos = op.intentos + 1;
        const backoff = BACKOFFS[Math.min(intentos - 1, BACKOFFS.length - 1)];
        await db.sync.update(op.id, {
          estado: 'error',
          intentos,
          proximoIntento: Date.now() + backoff,
          error: e?.message ?? String(e),
        });
      }
    }
  } finally {
    corriendo = false;
  }
  return { enviados, pendientes: await pendientes() };
}

let intervalo: ReturnType<typeof setInterval> | null = null;
export function iniciarSync() {
  if (intervalo) return;
  const tick = () => {
    procesarCola().catch(() => {});
  };
  window.addEventListener('online', tick);
  intervalo = setInterval(tick, 30_000);
  tick();
}

export async function limpiarEnviados() {
  await db.sync.where('estado').equals('enviado').delete();
}
