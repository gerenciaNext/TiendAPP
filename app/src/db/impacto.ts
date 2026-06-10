// ============================================================
// impacto.ts — "Tarjeta de impacto": traduce el uso de la app en valor
// para el tendero y para la narrativa ante el Ministerio. Cifras HONESTAS,
// calculadas de los datos locales reales (no inventadas).
// ============================================================
import { db } from './schema';
import { getAjuste, setAjuste } from './repos';

// Contadores que las funciones de las features incrementan a lo largo del mes.
const K_PRECIOS = 'impacto.preciosCorregidos';
const K_LICOR = 'impacto.licorEvitado';
const K_COMPROBANTES = 'impacto.comprobantesRevisados';

/** Incrementa un contador de impacto (persistente). */
export async function sumarImpacto(clave: 'precios' | 'licor' | 'comprobantes', n = 1): Promise<void> {
  const k = clave === 'precios' ? K_PRECIOS : clave === 'licor' ? K_LICOR : K_COMPROBANTES;
  const actual = await getAjuste<number>(k, 0);
  await setAjuste(k, actual + n);
}

export interface Impacto {
  ventasMes: number;
  totalMes: number;
  diasCuadrados: number;
  diasConCierre: number;
  preciosCorregidos: number;
  licorEvitado: number;
  comprobantesRevisados: number;
  /** Frase lista para mostrar en la tarjeta. */
  titular: string;
}

function inicioDeMes(): number {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}

const cop = (n: number) => '$' + Math.round(n).toLocaleString('es-CO');

/** Calcula el resumen de impacto del mes en curso. */
export async function calcularImpacto(): Promise<Impacto> {
  const desde = inicioDeMes();
  const ventas = (await db.ventas.where('creadaEn').above(desde).toArray()).filter((v) => !v.esPrueba && !v.anulada);
  const totalMes = ventas.reduce((s, v) => s + v.total, 0);

  const cierres = (await db.cierres.toArray()).filter((c) => c.creadoEn >= desde);
  const diasConCierre = cierres.length;
  const diasCuadrados = cierres.filter((c) => c.diferencia === 0 || c.diferencia == null).length;

  const preciosCorregidos = await getAjuste<number>(K_PRECIOS, 0);
  const licorEvitado = await getAjuste<number>(K_LICOR, 0);
  const comprobantesRevisados = await getAjuste<number>(K_COMPROBANTES, 0);

  const partes: string[] = [];
  if (preciosCorregidos > 0) partes.push(`evitó ${preciosCorregidos} ${preciosCorregidos === 1 ? 'error de precio' : 'errores de precio'}`);
  if (diasConCierre > 0) partes.push(`cuadró la caja ${diasCuadrados} de ${diasConCierre} días`);
  if (licorEvitado > 0) partes.push(`respetó la Ley Zanahoria ${licorEvitado} ${licorEvitado === 1 ? 'vez' : 'veces'}`);
  const titular = partes.length
    ? `Este mes ${partes.join(', ')}.`
    : `Este mes registró ${ventas.length} ventas por ${cop(totalMes)}.`;

  return {
    ventasMes: ventas.length,
    totalMes,
    diasCuadrados,
    diasConCierre,
    preciosCorregidos,
    licorEvitado,
    comprobantesRevisados,
    titular,
  };
}
