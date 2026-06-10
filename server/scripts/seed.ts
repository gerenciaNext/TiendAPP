import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { pool } from '../src/db.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));

interface Prod {
  id: string; ean: string | null; nombre: string; marca: string | null;
  presentacion: string | null; categoria: string; precio_sugerido: number | null;
  unidad: string; pack_de: string | null; pack_unidades: number | null; es_barrio: boolean;
}

const path = join(__dirname, '..', '..', 'app', 'src', 'data', 'catalogo.json');
const productos: Prod[] = JSON.parse(readFileSync(path, 'utf8'));

// Mapa de imágenes por EAN (cache local de Open Food Facts, ODbL).
let imagenes: Record<string, string> = {};
try {
  const ip = join(__dirname, '..', '..', 'app', 'src', 'data', 'imagenes.json');
  imagenes = JSON.parse(readFileSync(ip, 'utf8'));
} catch {
  imagenes = {};
}

try {
  let n = 0;
  for (const p of productos) {
    const imagen = p.ean ? imagenes[p.ean] ?? null : null;
    await pool.query(
      `insert into products (id, ean, nombre, marca, presentacion, categoria, precio_sugerido, unidad, pack_de, pack_unidades, es_barrio, imagen)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       on conflict (id) do update set
         ean = excluded.ean, nombre = excluded.nombre, marca = excluded.marca,
         presentacion = excluded.presentacion, categoria = excluded.categoria,
         precio_sugerido = excluded.precio_sugerido, unidad = excluded.unidad,
         pack_de = excluded.pack_de, pack_unidades = excluded.pack_unidades,
         es_barrio = excluded.es_barrio, imagen = excluded.imagen`,
      [p.id, p.ean, p.nombre, p.marca, p.presentacion, p.categoria, p.precio_sugerido, p.unidad, p.pack_de, p.pack_unidades, p.es_barrio, imagen],
    );
    n++;
  }
  console.log(`✅ Catálogo cargado a Postgres: ${n} productos.`);
} catch (e: any) {
  console.error('❌ Error sembrando catálogo:', e?.message ?? e);
  process.exitCode = 1;
} finally {
  await pool.end();
}
