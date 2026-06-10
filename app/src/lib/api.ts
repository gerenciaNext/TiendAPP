// Cliente del API de TiendAPP.
// La PWA se sirve por HTTPS, así que las llamadas al API van same-origin bajo
// "/api" (proxy de Vite hacia el server :8787). Esto evita el bloqueo de
// "contenido mixto" (https -> http) del navegador en el celular. En producción
// se puede sobreescribir con VITE_API_URL.
function baseUrl(): string {
  const env = (import.meta as any).env?.VITE_API_URL;
  if (env) return env as string;
  return '/api';
}

export const API_BASE = baseUrl();

// URL ABSOLUTA y pública del server (puerto 8787) para cosas que se abren en
// OTRO dispositivo (p. ej. el QR de pago que escanea el cliente). Ese
// dispositivo no es la PWA, así que http directo está bien.
export function urlPublica(path: string): string {
  const host = typeof location !== 'undefined' ? location.hostname : 'localhost';
  const proto = typeof location !== 'undefined' && location.protocol === 'https:' ? 'https' : 'http';
  // El simulador de billetera se sirve por http en :8787; si la PWA es https,
  // igualmente usamos http directo al server (el cliente lo abre en su navegador).
  return `${proto === 'https' ? 'http' : proto}://${host}:8787${path}`;
}

export async function apiFetch(path: string, init?: RequestInit, timeoutMs = 6000): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(API_BASE + path, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

export async function apiOnline(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    const r = await apiFetch('/salud', {}, 2500);
    return r.ok;
  } catch {
    return false;
  }
}
