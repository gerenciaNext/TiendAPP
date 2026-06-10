import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { pool } from '../src/db.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dir = join(__dirname, '..', 'migrations');

// Aplica todas las migraciones .sql en orden (001_, 002_, …). Todas son idempotentes.
const archivos = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

try {
  for (const f of archivos) {
    const sql = readFileSync(join(dir, f), 'utf8');
    await pool.query(sql);
    console.log(`✅ Migración aplicada: ${f}`);
  }
  console.log('✅ Todas las migraciones aplicadas sobre la base "tiendly".');
} catch (e: any) {
  console.error('❌ Error aplicando la migración:', e?.message ?? e);
  process.exitCode = 1;
} finally {
  await pool.end();
}
