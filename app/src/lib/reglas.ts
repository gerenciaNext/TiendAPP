// ============================================================
// reglas.ts — Reglas de negocio "blandas" que protegen al tendero:
//  - Reloj de Ley Zanahoria (horario legal de venta de cerveza/licor).
//  - Anti-error de precio (avisa precios atípicos antes de cobrar).
// Todo es local/offline y configurable. Solo avisa o bloquea; nunca rompe.
// ============================================================
import type { ItemCanasta } from '../types';

const PALABRAS_LICOR = [
  'cerveza', 'cervezas', 'aguila', 'águila', 'poker', 'póker', 'pilsen', 'club colombia',
  'costeña', 'costena', 'corona', 'heineken', 'andina', 'aguardiente', 'guaro', 'ron',
  'aguardient', 'antioqueño', 'antioqueno', 'nectar', 'néctar', 'whisky', 'vodka',
  'tequila', 'vino', 'licor', 'cristal', 'six pack', 'sixpack',
];

/** ¿El ítem es cerveza o licor (sujeto a Ley Zanahoria)? */
export function esCervezaOLicor(nombre: string, categoria?: string | null): boolean {
  const t = `${nombre} ${categoria ?? ''}`.toLowerCase();
  return PALABRAS_LICOR.some((p) => t.includes(p));
}

/** ¿Algún ítem de la canasta es cerveza/licor? */
export function canastaTieneLicor(items: ItemCanasta[]): boolean {
  return items.some((i) => esCervezaOLicor(i.nombre));
}

export interface LeyZanahoriaConfig {
  /** Si está activa, se evalúa el horario. */
  activa: boolean;
  /** Si true, bloquea la venta fuera de horario; si false, solo avisa. */
  bloquear: boolean;
  /** Hora a la que ABRE la venta de licor (formato "HH:MM"). */
  inicio: string;
  /** Hora a la que CIERRA (formato "HH:MM"). Puede pasar de medianoche. */
  fin: string;
}

// Por defecto: permitido 11:00 a 01:00 (madrugada). Configurable por municipio.
export const LEY_ZANAHORIA_DEFECTO: LeyZanahoriaConfig = {
  activa: true,
  bloquear: false,
  inicio: '11:00',
  fin: '01:00',
};

function aMinutos(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  return (h || 0) * 60 + (m || 0);
}

/** ¿La hora actual está dentro del horario permitido de venta de licor? */
export function dentroDeHorario(cfg: LeyZanahoriaConfig, ahora = new Date()): boolean {
  const min = ahora.getHours() * 60 + ahora.getMinutes();
  const ini = aMinutos(cfg.inicio);
  const fin = aMinutos(cfg.fin);
  // Rango que cruza la medianoche (p. ej. 11:00 → 01:00).
  if (fin <= ini) return min >= ini || min < fin;
  return min >= ini && min < fin;
}

export interface AvisoLicor {
  /** Hay cerveza/licor fuera de horario. */
  fueraDeHorario: boolean;
  bloquear: boolean;
  mensaje: string;
}

/** Evalúa la Ley Zanahoria para la canasta actual. */
export function revisarLeyZanahoria(items: ItemCanasta[], cfg: LeyZanahoriaConfig, ahora = new Date()): AvisoLicor | null {
  if (!cfg.activa || !canastaTieneLicor(items)) return null;
  if (dentroDeHorario(cfg, ahora)) return null;
  return {
    fueraDeHorario: true,
    bloquear: cfg.bloquear,
    mensaje: `Por la Ley Zanahoria, la venta de cerveza y licor está permitida de ${cfg.inicio} a ${cfg.fin}. En este momento está fuera de ese horario.`,
  };
}

/**
 * Anti-error de precio: detecta precios atípicos comparando contra una
 * referencia (precio sugerido o histórico). Útil para evitar "$30.000 por un pan".
 * @returns mensaje de advertencia o null si el precio es razonable.
 */
export function precioAtipico(nombre: string, precio: number, referencia?: number | null): string | null {
  if (precio <= 0) return null;
  // Sin referencia: solo avisamos por valores absurdamente altos para barrio.
  if (referencia == null || referencia <= 0) {
    if (precio >= 200000) return `¿Seguro ${formato(precio)} por «${nombre}»? Es un valor muy alto.`;
    return null;
  }
  if (precio >= referencia * 4 && precio - referencia > 3000) {
    return `¿Seguro ${formato(precio)} por «${nombre}»? Normalmente cuesta unos ${formato(referencia)}.`;
  }
  if (precio <= referencia * 0.25 && referencia - precio > 1000) {
    return `¿Seguro ${formato(precio)} por «${nombre}»? Parece muy barato (normal ~${formato(referencia)}).`;
  }
  return null;
}

function formato(n: number): string {
  return '$' + Math.round(n).toLocaleString('es-CO');
}
