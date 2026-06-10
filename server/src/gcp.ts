// ============================================================
// gcp.ts — Integraciones reales con Google Cloud para TiendAPP
// ------------------------------------------------------------
// Expone 4 endpoints (registrados como plugin Fastify):
//   POST /ocr/cuaderno     Vision documentTextDetection (manuscrito del fiado)
//   POST /ocr/comprobante  Vision textDetection (verifica Nequi/Daviplata)
//   POST /voz/transcribir  Speech-to-Text (es-CO)
//   POST /voz/leer         Text-to-Speech (es-CO)
//
// PRINCIPIO DE DEMO: nada aquí puede tumbar el servidor ni el demo.
// - Los clientes de GCP se cargan de forma perezosa (lazy) dentro de try/catch.
// - Si faltan credenciales o GCP no responde, cada endpoint responde
//   { ok:false, disponible:false, error } con HTTP 200 para que el cliente
//   haga su propio fallback (Web Speech / captura manual) sin error duro.
// ============================================================
import type { FastifyInstance } from 'fastify';
import { config } from 'dotenv';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Cargar credenciales del archivo gitignored server/secrets/gcp.env.
const gcpEnvPath = join(__dirname, '..', 'secrets', 'gcp.env');
if (existsSync(gcpEnvPath)) config({ path: gcpEnvPath });

// Resolver GOOGLE_APPLICATION_CREDENTIALS a ruta absoluta (las libs de GCP la usan).
const credRel = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? './secrets/gcp-service-account.json';
const credAbs = resolve(__dirname, '..', credRel.replace(/^\.\//, ''));
const credCandidates = [credAbs, resolve(process.cwd(), credRel.replace(/^\.\//, ''))];
const credPath = credCandidates.find((p) => existsSync(p));
if (credPath) process.env.GOOGLE_APPLICATION_CREDENTIALS = credPath;

const BUCKET = process.env.GOOGLE_CLOUD_BUCKET_NAME ?? 'next-voice-documents';
const PROJECT = process.env.GOOGLE_CLOUD_PROJECT_ID ?? 'nextvoice';

/** ¿Hay credenciales en disco para intentar usar GCP? */
export function gcpConfigurado(): boolean {
  return !!credPath;
}

// --- Clientes perezosos (se importan solo cuando se usan, para no frenar el arranque) ---
let _vision: any = null;
let _storage: any = null;
let _speech: any = null;
let _tts: any = null;

async function vision() {
  if (_vision) return _vision;
  const { ImageAnnotatorClient } = await import('@google-cloud/vision');
  _vision = new ImageAnnotatorClient();
  return _vision;
}
async function storage() {
  if (_storage) return _storage;
  const { Storage } = await import('@google-cloud/storage');
  _storage = new Storage({ projectId: PROJECT });
  return _storage;
}
async function speech() {
  if (_speech) return _speech;
  const { SpeechClient } = await import('@google-cloud/speech');
  _speech = new SpeechClient();
  return _speech;
}
async function tts() {
  if (_tts) return _tts;
  const textToSpeech = await import('@google-cloud/text-to-speech');
  _tts = new textToSpeech.TextToSpeechClient();
  return _tts;
}

/** Decodifica un dataURL o base64 puro a Buffer. */
function aBuffer(dato: string): Buffer {
  const limpio = dato.includes(',') ? dato.slice(dato.indexOf(',') + 1) : dato;
  return Buffer.from(limpio, 'base64');
}

/** Sube un buffer al bucket de respaldo; nunca lanza (mejor-esfuerzo). */
async function guardarEnBucket(buf: Buffer, prefijo: string, contentType: string): Promise<string | null> {
  try {
    const s = await storage();
    const nombre = `tiendapp/${prefijo}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await s.bucket(BUCKET).file(nombre).save(buf, { contentType, resumable: false });
    return `gs://${BUCKET}/${nombre}`;
  } catch {
    return null;
  }
}

// ---------- Parsers de texto (es-CO) ----------

/** Normaliza un monto colombiano ("$5.000", "5,000", "12500") a número entero. */
export function parsearMonto(s: string): number | null {
  const limpio = s.replace(/[^\d.,]/g, '');
  if (!limpio) return null;
  // En Colombia el punto es separador de miles. Quitamos puntos y comas.
  const n = parseInt(limpio.replace(/[.,]/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Extrae pares { nombre, monto } de un texto manuscrito de cuaderno de fiado.
 * Heurística tolerante: por cada línea busca un nombre/apodo y el último número.
 */
export function parsearCuaderno(texto: string): Array<{ nombre: string; monto: number }> {
  const filas: Array<{ nombre: string; monto: number }> = [];
  const lineas = texto.split(/\r?\n/);
  for (const linea of lineas) {
    const l = linea.trim();
    if (l.length < 2) continue;
    // Buscar todos los números tipo monto en la línea.
    const nums = l.match(/\$?\s?\d{1,3}(?:[.,]\d{3})+|\$?\s?\d{3,7}/g);
    if (!nums || !nums.length) continue;
    const monto = parsearMonto(nums[nums.length - 1]);
    if (!monto || monto < 100) continue; // descartar números chiquitos (cantidades)
    // Nombre = lo que queda al quitar montos y signos.
    let nombre = l.replace(/\$?\s?\d{1,3}(?:[.,]\d{3})+|\$?\s?\d{3,7}/g, '').replace(/[:\-–—.]+/g, ' ').trim();
    nombre = nombre.replace(/\s+/g, ' ');
    if (nombre.length < 2) nombre = 'Cliente';
    filas.push({ nombre, monto });
  }
  return filas;
}

const RE_FECHA = /\b(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{4}[\/\-.]\d{1,2}[\/\-.]\d{1,2})\b/;
const BILLETERAS = ['nequi', 'daviplata', 'bancolombia', 'bre-b', 'breb', 'movii', 'dale'];

/** Analiza el texto de un comprobante de pago (Nequi/Daviplata). */
export function parsearComprobante(texto: string, montoEsperado?: number) {
  const t = texto.toLowerCase();
  // Monto: tomar el mayor monto plausible del texto.
  const candidatos = (texto.match(/\$?\s?\d{1,3}(?:[.,]\d{3})+|\$?\s?\d{4,8}/g) ?? [])
    .map(parsearMonto)
    .filter((n): n is number => !!n && n >= 500);
  const monto = candidatos.length ? Math.max(...candidatos) : null;
  const fecha = (texto.match(RE_FECHA)?.[0]) ?? null;
  const billetera = BILLETERAS.find((b) => t.includes(b)) ?? null;
  // Señales de comprobante real: nombre de billetera + indicios de éxito.
  const exito = /(exitos|aprobad|enviad|recib|comprobante|transferencia|movimiento)/i.test(texto);

  const señales: string[] = [];
  let sospechoso = false;
  if (!billetera) { señales.push('No se reconoce la billetera (Nequi/Daviplata).'); sospechoso = true; }
  if (!exito) { señales.push('No aparece confirmación de transacción.'); sospechoso = true; }
  if (!monto) { señales.push('No se detectó un monto claro.'); sospechoso = true; }
  let coincideMonto: boolean | null = null;
  if (montoEsperado != null && monto != null) {
    coincideMonto = Math.abs(monto - montoEsperado) <= Math.max(50, montoEsperado * 0.01);
    if (!coincideMonto) {
      señales.push(`El monto del comprobante ($${monto.toLocaleString('es-CO')}) no coincide con la venta ($${montoEsperado.toLocaleString('es-CO')}).`);
      sospechoso = true;
    }
  }

  const verdicto = sospechoso ? 'sospechoso' : 'verificado';
  return { verdicto, monto, fecha, billetera, coincideMonto, exito, señales };
}

// ============================================================
//  Plugin Fastify con las 4 rutas
// ============================================================
export async function registrarRutasGcp(app: FastifyInstance) {
  // Respuesta estándar cuando GCP no está disponible (el cliente hará fallback).
  const noDisponible = (error: string) => ({ ok: false, disponible: false, error });

  app.get('/gcp/estado', async () => ({
    ok: true,
    configurado: gcpConfigurado(),
    proyecto: PROJECT,
    bucket: BUCKET,
  }));

  // ---- OCR del cuaderno viejo de fiado (RF-FIA-06, ahora REAL) ----
  app.post('/ocr/cuaderno', async (req, reply) => {
    if (!gcpConfigurado()) return reply.send(noDisponible('credenciales_gcp_ausentes'));
    const body = (req.body ?? {}) as { imagenBase64?: string };
    if (!body.imagenBase64) return reply.code(400).send({ ok: false, error: 'imagenBase64 requerido' });
    try {
      const buf = aBuffer(body.imagenBase64);
      const gsUri = await guardarEnBucket(buf, 'cuaderno', 'image/jpeg');
      const v = await vision();
      const [res] = await v.documentTextDetection({ image: { content: buf } });
      const texto = res?.fullTextAnnotation?.text ?? '';
      const clientes = parsearCuaderno(texto);
      return { ok: true, disponible: true, texto, clientes, respaldo: gsUri };
    } catch (e: any) {
      req.log?.warn?.(e);
      return reply.send(noDisponible(e?.message ?? 'error_vision'));
    }
  });

  // ---- Verificar comprobante de pago (RF-PAG-03) ----
  app.post('/ocr/comprobante', async (req, reply) => {
    if (!gcpConfigurado()) return reply.send(noDisponible('credenciales_gcp_ausentes'));
    const body = (req.body ?? {}) as { imagenBase64?: string; montoEsperado?: number };
    if (!body.imagenBase64) return reply.code(400).send({ ok: false, error: 'imagenBase64 requerido' });
    try {
      const buf = aBuffer(body.imagenBase64);
      const gsUri = await guardarEnBucket(buf, 'comprobante', 'image/jpeg');
      const v = await vision();
      const [res] = await v.textDetection({ image: { content: buf } });
      const texto = res?.fullTextAnnotation?.text ?? res?.textAnnotations?.[0]?.description ?? '';
      const analisis = parsearComprobante(texto, body.montoEsperado);
      return { ok: true, disponible: true, ...analisis, texto, respaldo: gsUri };
    } catch (e: any) {
      req.log?.warn?.(e);
      return reply.send(noDisponible(e?.message ?? 'error_vision'));
    }
  });

  // ---- Vision: etiquetas de una foto de producto (sugerir nombre) ----
  // Opcional: al "Tomar foto del producto", sugiere posibles nombres.
  app.post('/vision/etiquetas', async (req, reply) => {
    if (!gcpConfigurado()) return reply.send(noDisponible('credenciales_gcp_ausentes'));
    const body = (req.body ?? {}) as { imagenBase64?: string };
    if (!body.imagenBase64) return reply.code(400).send({ ok: false, error: 'imagenBase64 requerido' });
    try {
      const buf = aBuffer(body.imagenBase64);
      const v = await vision();
      const [res] = await v.labelDetection({ image: { content: buf } });
      const etiquetas = (res?.labelAnnotations ?? [])
        .filter((l: any) => (l.score ?? 0) >= 0.6)
        .map((l: any) => l.description)
        .slice(0, 6);
      return { ok: true, disponible: true, etiquetas };
    } catch (e: any) {
      req.log?.warn?.(e);
      return reply.send(noDisponible(e?.message ?? 'error_vision'));
    }
  });

  // ---- Speech-to-Text (es-CO) ----
  app.post('/voz/transcribir', async (req, reply) => {
    if (!gcpConfigurado()) return reply.send(noDisponible('credenciales_gcp_ausentes'));
    const body = (req.body ?? {}) as { audioBase64?: string; encoding?: string; sampleRate?: number };
    if (!body.audioBase64) return reply.code(400).send({ ok: false, error: 'audioBase64 requerido' });
    try {
      const s = await speech();
      const [res] = await s.recognize({
        audio: { content: aBuffer(body.audioBase64).toString('base64') },
        config: {
          encoding: (body.encoding as any) ?? 'WEBM_OPUS',
          sampleRateHertz: body.sampleRate ?? 48000,
          languageCode: 'es-CO',
          alternativeLanguageCodes: ['es-US'],
          enableAutomaticPunctuation: true,
        },
      });
      const transcript = (res?.results ?? [])
        .map((r: any) => r.alternatives?.[0]?.transcript ?? '')
        .join(' ')
        .trim();
      return { ok: true, disponible: true, transcript };
    } catch (e: any) {
      req.log?.warn?.(e);
      return reply.send(noDisponible(e?.message ?? 'error_speech'));
    }
  });

  // ---- Text-to-Speech (es-CO) — "Que me lo lea" ----
  app.post('/voz/leer', async (req, reply) => {
    if (!gcpConfigurado()) return reply.send(noDisponible('credenciales_gcp_ausentes'));
    const body = (req.body ?? {}) as { texto?: string };
    if (!body.texto) return reply.code(400).send({ ok: false, error: 'texto requerido' });
    try {
      const c = await tts();
      const [res] = await c.synthesizeSpeech({
        input: { text: body.texto },
        voice: { languageCode: 'es-US', name: 'es-US-Neural2-B', ssmlGender: 'MALE' },
        audioConfig: { audioEncoding: 'MP3', speakingRate: 0.98 },
      });
      const audio = res?.audioContent;
      const audioBase64 = audio ? Buffer.from(audio).toString('base64') : '';
      return { ok: true, disponible: true, audioBase64, mime: 'audio/mp3' };
    } catch (e: any) {
      req.log?.warn?.(e);
      return reply.send(noDisponible(e?.message ?? 'error_tts'));
    }
  });
}
