// Diagnóstico de conexión a Postgres (GCP). Prueba campos discretos vía dotenv
// y, como respaldo, una cadena de conexión con caracteres especiales URL-encoded.
// No bloquea el demo: solo reporta el resultado exacto.
import pg from 'pg';
import { config } from 'dotenv';

config();

function mask(s?: string): string {
  if (!s) return '(vacío)';
  return s.length <= 4 ? '****' : s.slice(0, 2) + '***' + s.slice(-2);
}

async function intento(nombre: string, cfg: pg.PoolConfig) {
  const pool = new pg.Pool({ ...cfg, connectionTimeoutMillis: 8000, max: 1 });
  try {
    const r = await pool.query('select now() as now, current_user, current_database()');
    console.log(`✅ [${nombre}] OK ->`, r.rows[0]);
    return true;
  } catch (e: any) {
    console.error(`❌ [${nombre}] ${e?.code ?? ''} ${e?.message ?? e}`);
    return false;
  } finally {
    await pool.end().catch(() => {});
  }
}

console.log('Host:', process.env.PGHOST, 'DB:', process.env.PGDATABASE, 'User:', process.env.PGUSER, 'Pass:', mask(process.env.PGPASSWORD));

const ssl = { rejectUnauthorized: false } as const;

const a = await intento('campos+ssl', {
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT ?? 5432),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  ssl,
});

let b = false;
if (!a) {
  const pwd = encodeURIComponent(process.env.PGPASSWORD ?? '');
  const cs = `postgresql://${process.env.PGUSER}:${pwd}@${process.env.PGHOST}:${process.env.PGPORT}/${process.env.PGDATABASE}`;
  b = await intento('cadena-encoded', { connectionString: cs, ssl });
}

process.exit(a || b ? 0 : 1);
