// ============================================================
// permisos.ts — Cámara, micrófono y contexto seguro (HTTPS).
// ------------------------------------------------------------
// getUserMedia y SpeechRecognition SOLO funcionan en "contexto seguro"
// (https:// o localhost). En http://<ip-lan> el navegador los bloquea.
// Estas utilidades verifican el contexto y traducen los errores técnicos
// a mensajes claros para el tendero, con respaldo táctil siempre.
// ============================================================

/** ¿La página corre en contexto seguro (https o localhost)? */
export function contextoSeguro(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.isSecureContext) return true;
  const h = location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h === '::1';
}

/** ¿El navegador expone cámara/micrófono? (además del contexto seguro) */
export function soportaCamara(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export interface ResultadoPermiso {
  ok: boolean;
  stream?: MediaStream;
  motivo?: 'inseguro' | 'sin-soporte' | 'denegado' | 'sin-camara' | 'error';
  mensaje?: string;
}

const MSG_INSEGURO =
  'Para usar la cámara o el micrófono, abra la app por https:// (candado). ' +
  'En el teléfono toque «Avanzado → Continuar» la primera vez.';

/** Pide acceso a la cámara trasera. Nunca lanza: devuelve un resultado claro. */
export async function pedirCamara(facingMode: 'environment' | 'user' = 'environment'): Promise<ResultadoPermiso> {
  if (!contextoSeguro()) return { ok: false, motivo: 'inseguro', mensaje: MSG_INSEGURO };
  if (!soportaCamara()) return { ok: false, motivo: 'sin-soporte', mensaje: 'Este teléfono no permite abrir la cámara desde la app. Use «Elegir de la galería».' };
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facingMode } },
      audio: false,
    });
    return { ok: true, stream };
  } catch (e: any) {
    const name = e?.name ?? '';
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      return { ok: false, motivo: 'denegado', mensaje: 'Active el permiso de la cámara: toque el candado del navegador → Permisos → Cámara.' };
    }
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      return { ok: false, motivo: 'sin-camara', mensaje: 'No encontramos cámara en este equipo. Use «Elegir de la galería».' };
    }
    return { ok: false, motivo: 'error', mensaje: 'No pudimos abrir la cámara. Intente de nuevo o use «Elegir de la galería».' };
  }
}

/** Mensaje de ayuda cuando el dictado por voz falla por contexto inseguro. */
export function mensajeMicInseguro(): string {
  return contextoSeguro()
    ? 'Active el permiso del micrófono o escriba con el teclado.'
    : 'El micrófono solo funciona por https:// (candado). Mientras tanto, escriba con el teclado.';
}
