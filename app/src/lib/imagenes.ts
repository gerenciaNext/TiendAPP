// ============================================================
// Resolución de imágenes de producto (offline-first).
// ------------------------------------------------------------
// Las imágenes se obtienen de varias fuentes libres (Open Food Facts/ODbL,
// Wikipedia y Wikimedia Commons/CC) y se cachean localmente en /productos/
// vía el script `app/scripts/enriquecer-imagenes.mjs`. El mapa
// data/imagenes.json asocia ean -> ruta local servida por la PWA (funciona
// sin internet). La procedencia/atribución de cada imagen está en
// data/imagenes-creditos.json y public/productos/CREDITS.md.
// Si un producto no tiene imagen, la UI usa el ícono de su categoría.
// ============================================================
import mapaRaw from '../data/imagenes.json';

type MapaImagenes = Record<string, string>;
const MAPA = mapaRaw as MapaImagenes;

/** Devuelve la ruta/URL de imagen cacheada para un EAN, o null. */
export function imagenPorEan(ean: string | null | undefined): string | null {
  if (!ean) return null;
  return MAPA[ean] ?? null;
}

interface ConImagen {
  ean?: string | null;
  foto?: string | null;
  imagen?: string | null;
}

/**
 * Resuelve la mejor imagen para un producto, en orden de prioridad:
 *   1. foto tomada por el tendero (dataURL)
 *   2. campo imagen ya guardado (catálogo/OFF)
 *   3. imagen cacheada por EAN (data/imagenes.json)
 * Devuelve null si no hay ninguna (la UI muestra el ícono de categoría).
 */
export function imagenDe(p: ConImagen): string | null {
  if (p.foto) return p.foto;
  if (p.imagen) return p.imagen;
  return imagenPorEan(p.ean);
}

/** ¿Cuántos productos del catálogo tienen imagen cacheada? (diagnóstico) */
export function totalImagenesCacheadas(): number {
  return Object.keys(MAPA).length;
}

export const ATRIBUCION_IMAGENES =
  'Imágenes de productos: Open Food Facts (open data, ODbL) y Wikipedia / ' +
  'Wikimedia Commons (Creative Commons). Cacheadas localmente para uso offline. ' +
  'Ver app/public/productos/CREDITS.md.';
