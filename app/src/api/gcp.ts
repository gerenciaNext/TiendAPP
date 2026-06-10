// ============================================================
// api/gcp.ts — Cliente de las integraciones GCP del servidor.
// ------------------------------------------------------------
// Cada función degrada con elegancia: si el servidor o GCP no responden,
// devuelve { disponible:false } y la UI usa su propio respaldo (captura
// manual, Web Speech, speechSynthesis del navegador). El demo NUNCA falla.
// ============================================================
import { apiFetch } from '../lib/api';
import { leer as leerNavegador } from '../lib/voz';

export interface FilaCuaderno {
  nombre: string;
  monto: number;
}

export interface ResultadoCuaderno {
  disponible: boolean;
  clientes: FilaCuaderno[];
  texto?: string;
  error?: string;
}

export interface ResultadoComprobante {
  disponible: boolean;
  verdicto?: 'verificado' | 'sospechoso';
  monto?: number | null;
  fecha?: string | null;
  billetera?: string | null;
  coincideMonto?: boolean | null;
  señales?: string[];
  error?: string;
}

export interface ProductoPorEan {
  disponible: boolean;
  nombre?: string;
  marca?: string | null;
  categoria?: string | null;
  imagen?: string | null;
  fuente?: 'catalogo' | 'openfoodfacts';
}

/**
 * Busca datos de un producto por código de barras (EAN) usando el servidor,
 * que consulta primero el catálogo local y luego Open Food Facts (ODbL).
 * Degrada a { disponible:false } sin internet para que la UI pida solo el precio.
 */
export async function buscarProductoPorEan(ean: string): Promise<ProductoPorEan> {
  try {
    const r = await apiFetch(`/producto/por-ean/${encodeURIComponent(ean)}`, {}, 10000);
    if (!r.ok) return { disponible: false };
    const j = (await r.json()) as any;
    if (!j || j.encontrado === false) return { disponible: false };
    return {
      disponible: true,
      nombre: j.nombre,
      marca: j.marca ?? null,
      categoria: j.categoria ?? null,
      imagen: j.imagen ?? null,
      fuente: j.fuente,
    };
  } catch {
    return { disponible: false };
  }
}

async function postJson<T>(path: string, body: unknown, timeoutMs = 20000): Promise<T | null> {
  try {
    const r = await apiFetch(
      path,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
      timeoutMs,
    );
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

/** Quita el prefijo dataURL ("data:image/...;base64,") si viene. */
function soloBase64(dato: string): string {
  return dato.includes(',') ? dato.slice(dato.indexOf(',') + 1) : dato;
}

/**
 * OCR del cuaderno viejo de fiado (Vision, manuscrito).
 * @param imagenBase64 dataURL o base64 de la foto del cuaderno.
 * @returns lista de { nombre, monto } para que el tendero confirme/edite.
 */
export async function ocrCuaderno(imagenBase64: string): Promise<ResultadoCuaderno> {
  const res = await postJson<any>('/ocr/cuaderno', { imagenBase64: soloBase64(imagenBase64) });
  if (!res || res.disponible === false) {
    return { disponible: false, clientes: [], error: res?.error ?? 'sin_conexion' };
  }
  return { disponible: true, clientes: res.clientes ?? [], texto: res.texto };
}

/**
 * Verifica un comprobante de pago (Nequi/Daviplata) contra el monto esperado.
 * @param imagenBase64 foto/captura del comprobante.
 * @param montoEsperado total de la venta para comparar (opcional).
 */
export async function ocrComprobante(imagenBase64: string, montoEsperado?: number): Promise<ResultadoComprobante> {
  const res = await postJson<any>('/ocr/comprobante', { imagenBase64: soloBase64(imagenBase64), montoEsperado });
  if (!res || res.disponible === false) {
    return { disponible: false, error: res?.error ?? 'sin_conexion' };
  }
  return {
    disponible: true,
    verdicto: res.verdicto,
    monto: res.monto,
    fecha: res.fecha,
    billetera: res.billetera,
    coincideMonto: res.coincideMonto,
    señales: res.señales ?? [],
  };
}

/**
 * Transcribe audio corto con Speech-to-Text (es-CO). Respaldo del Web Speech.
 * @param audioBase64 audio (WEBM/OPUS típicamente) en base64.
 */
export async function transcribir(audioBase64: string, encoding = 'WEBM_OPUS'): Promise<{ disponible: boolean; transcript?: string }> {
  const res = await postJson<any>('/voz/transcribir', { audioBase64: soloBase64(audioBase64), encoding });
  if (!res || res.disponible === false) return { disponible: false };
  return { disponible: true, transcript: res.transcript ?? '' };
}

/**
 * Lee un texto en voz alta. Intenta TTS de GCP (voz neutra) y, si no hay red,
 * cae al speechSynthesis del navegador (offline). Siempre "habla" algo si puede.
 */
export async function leerConVoz(texto: string): Promise<{ via: 'gcp' | 'navegador' | 'ninguno' }> {
  const res = await postJson<any>('/voz/leer', { texto }, 8000);
  if (res?.disponible && res.audioBase64) {
    try {
      const audio = new Audio(`data:${res.mime ?? 'audio/mp3'};base64,${res.audioBase64}`);
      await audio.play();
      return { via: 'gcp' };
    } catch {
      /* cae al navegador */
    }
  }
  if (typeof speechSynthesis !== 'undefined') {
    leerNavegador(texto);
    return { via: 'navegador' };
  }
  return { via: 'ninguno' };
}
