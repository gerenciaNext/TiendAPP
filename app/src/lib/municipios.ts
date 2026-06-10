// ============================================================
// Municipios de Colombia (DANE, ~1.100) para autocompletado OFFLINE.
// El dataset vive en data/municipios.json y se busca sin internet.
// ============================================================
import municipiosRaw from '../data/municipios.json';

export interface Municipio {
  nombre: string;
  departamento: string;
}

export const MUNICIPIOS = municipiosRaw as Municipio[];

// Normaliza para comparar sin tildes ni mayúsculas.
function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Busca municipios que coincidan con la consulta (offline).
 * Prioriza los que empiezan por el texto; tolera tildes y mayúsculas.
 * @param q texto del tendero ("buca", "mede", "bogota")
 * @param limite máximo de resultados (default 8)
 */
export function buscarMunicipios(q: string, limite = 8): Municipio[] {
  const query = norm(q);
  if (query.length < 1) return [];
  const empiezan: Municipio[] = [];
  const contienen: Municipio[] = [];
  for (const m of MUNICIPIOS) {
    const n = norm(m.nombre);
    if (n.startsWith(query)) empiezan.push(m);
    else if (n.includes(query)) contienen.push(m);
    if (empiezan.length >= limite) break;
  }
  return [...empiezan, ...contienen].slice(0, limite);
}

/** Etiqueta amigable: "Bucaramanga, Santander". */
export function etiquetaMunicipio(m: Municipio): string {
  return `${m.nombre}, ${m.departamento}`;
}
