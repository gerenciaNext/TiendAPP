// ============================================================
// comandoVoz.ts — Interpreta frases habladas del tendero a acciones.
//  "fíame cinco mil a Don Luis"      → { accion:'fiar', monto:5000, cliente:'Don Luis' }
//  "véndame una Coca-Cola personal"  → { accion:'vender', cantidad:1, producto:'Coca-Cola personal' }
//  "abóname tres mil a Marta"        → { accion:'abonar', monto:3000, cliente:'Marta' }
// Convierte números en palabras (es-CO) a enteros. Siempre hay equivalente táctil.
// ============================================================

const UNIDADES: Record<string, number> = {
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6,
  siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14,
  quince: 15, dieciseis: 16, dieciséis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiuno: 21, veintidos: 22, veintidós: 22, veintitres: 23, veintitrés: 23,
  veinticuatro: 24, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50,
  sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100,
  doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500,
  seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900,
};

/** Convierte una frase de números en palabras a entero (es-CO). null si no hay. */
export function palabrasANumero(texto: string): number | null {
  // ¿Ya viene en dígitos? ("5000", "$5.000", "2.500")
  const dig = texto.match(/\$?\s?\d{1,3}(?:[.,]\d{3})+|\$?\s?\d{2,8}/);
  if (dig) {
    const n = parseInt(dig[0].replace(/[^\d]/g, ''), 10);
    if (Number.isFinite(n)) return n;
  }
  const palabras = texto
    .toLowerCase()
    .replace(/[^a-záéíóúñ\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  let total = 0;
  let actual = 0;
  let encontrado = false;
  for (const p of palabras) {
    if (p === 'mil') {
      total += (actual === 0 ? 1 : actual) * 1000;
      actual = 0;
      encontrado = true;
    } else if (p === 'millon' || p === 'millón' || p === 'millones') {
      total += (actual === 0 ? 1 : actual) * 1000000;
      actual = 0;
      encontrado = true;
    } else if (p === 'y') {
      continue;
    } else if (p in UNIDADES) {
      actual += UNIDADES[p];
      encontrado = true;
    }
  }
  const n = total + actual;
  return encontrado && n > 0 ? n : null;
}

export type AccionVoz = 'vender' | 'fiar' | 'abonar' | 'buscar' | 'desconocido';

export interface ComandoVoz {
  accion: AccionVoz;
  monto?: number;
  cantidad?: number;
  producto?: string;
  cliente?: string;
  textoOriginal: string;
}

function extraerCliente(texto: string): string | undefined {
  const m = texto.match(/\ba\s+(.+)$/i);
  if (!m) return undefined;
  let c = m[1].trim();
  // Conservar títulos respetuosos en el nombre mostrado.
  c = c.replace(/\s+/g, ' ').trim();
  return c || undefined;
}

/**
 * Interpreta una frase hablada y devuelve la acción a ejecutar.
 * Si no reconoce un verbo, propone 'buscar' con el texto como producto.
 */
export function parsearComando(texto: string): ComandoVoz {
  const t = texto.trim();
  const low = t.toLowerCase();

  // FIAR: "fíame/fiar/anótale/apúntale ... a NOMBRE"
  if (/\b(f[ií]a(me|r|le)?|an[óo]tale|ap[úu]ntale|me\s+fia)\b/.test(low)) {
    const monto = palabrasANumero(low) ?? undefined;
    const cliente = extraerCliente(t);
    return { accion: 'fiar', monto, cliente, textoOriginal: t };
  }

  // ABONAR: "abóname/abonar/me abona ... a NOMBRE"
  if (/\b(ab[óo]na(me|r|le)?|me\s+abona|pag[óo]\s+)\b/.test(low)) {
    const monto = palabrasANumero(low) ?? undefined;
    const cliente = extraerCliente(t);
    return { accion: 'abonar', monto, cliente, textoOriginal: t };
  }

  // VENDER: "véndame/vender/agrega/échame una/dos COSA"
  if (/\b(v[ée]nd(eme|ame|er)|agrega(me)?|[ée]cha(me)?|p[óo]n(me|gase)?|dame)\b/.test(low)) {
    const cantidad = palabrasANumero(low) ?? 1;
    // Producto = texto tras el verbo, sin la cantidad ni el verbo.
    let producto = low
      .replace(/\b(v[ée]nd(eme|ame|er)|agrega(me)?|[ée]cha(me)?|p[óo]n(me|gase)?|dame)\b/, '')
      .replace(/\b(una?|unos|unas|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/, '')
      .replace(/\bde\b/, '')
      .trim();
    producto = producto.replace(/\s+/g, ' ');
    return { accion: 'vender', cantidad: cantidad > 0 && cantidad < 100 ? cantidad : 1, producto: producto || undefined, textoOriginal: t };
  }

  // Sin verbo claro: tratar como búsqueda de producto.
  return { accion: 'buscar', producto: t, textoOriginal: t };
}

/** Frase de confirmación hablada para el comando ejecutado. */
export function confirmacionDe(cmd: ComandoVoz, ok: boolean): string {
  const cop = (n?: number) => (n ? '$' + n.toLocaleString('es-CO') : '');
  if (!ok) return 'No entendí bien. Inténtelo otra vez o use los botones.';
  switch (cmd.accion) {
    case 'fiar':
      return `Listo. Le fié ${cop(cmd.monto)}${cmd.cliente ? ' a ' + cmd.cliente : ''}.`;
    case 'abonar':
      return `Listo. Abono de ${cop(cmd.monto)}${cmd.cliente ? ' de ' + cmd.cliente : ''}.`;
    case 'vender':
      return `Agregué ${cmd.cantidad ?? 1} ${cmd.producto ?? 'producto'}.`;
    default:
      return `Buscando ${cmd.producto ?? ''}.`;
  }
}
