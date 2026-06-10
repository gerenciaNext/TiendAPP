// Aplana el dataset de departamentos/ciudades de Colombia a una lista
// [{ nombre, departamento }] ordenada, para el autocompletado offline de
// municipios (DANE). Uso: node scripts/construir-municipios.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const txt = readFileSync(join(__dirname, '_colombia_raw.json'), 'utf8').replace(/^\uFEFF/, '');
const raw = JSON.parse(txt);

const municipios = [];
for (const dep of raw) {
  const departamento = dep.departamento;
  for (const ciudad of dep.ciudades ?? []) {
    municipios.push({ nombre: ciudad, departamento });
  }
}
municipios.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

const out = join(__dirname, '..', 'src', 'data', 'municipios.json');
writeFileSync(out, JSON.stringify(municipios), 'utf8');
console.log(`Municipios escritos: ${municipios.length} -> ${out}`);
