import pg from 'pg';
import { config } from 'dotenv';

config();

const useSsl = (process.env.PGSSL ?? 'true').toLowerCase() !== 'false';

export const pool = new pg.Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT ?? 5432),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  // Mantener el demo resiliente: no colgar la app si la BD no responde.
  connectionTimeoutMillis: 8000,
  idleTimeoutMillis: 30000,
  max: 6,
});

export async function ping(): Promise<{ ok: boolean; now?: string; error?: string }> {
  try {
    const r = await pool.query('select now() as now');
    return { ok: true, now: r.rows[0].now };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? String(e) };
  }
}
