// Formato colombiano: COP sin decimales, separador de miles con punto.
export function pesos(n: number): string {
  const v = Math.round(Number.isFinite(n) ? n : 0);
  return '$' + v.toLocaleString('es-CO', { maximumFractionDigits: 0 });
}

export function numero(n: number): string {
  return Math.round(n).toLocaleString('es-CO', { maximumFractionDigits: 0 });
}

const TZ = 'America/Bogota';

export function horaCorta(d: Date | string | number): string {
  const date = new Date(d);
  return date.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
}

export function fechaCorta(d: Date | string | number): string {
  const date = new Date(d);
  return date.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', timeZone: TZ });
}

export function fechaLarga(d: Date | string | number): string {
  const date = new Date(d);
  return date.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
}

// Clave de día (YYYY-MM-DD) en zona Bogotá, para agrupar ventas del día.
export function claveDia(d: Date | string | number = new Date()): string {
  const date = new Date(d);
  const f = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TZ });
  return f.format(date);
}

export function diasDesde(d: Date | string | number): number {
  const date = new Date(d).getTime();
  return Math.floor((Date.now() - date) / (1000 * 60 * 60 * 24));
}
