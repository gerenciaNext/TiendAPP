import { db } from './schema';
import { uid } from '../lib/id';
import { encolar } from './sync';
import { getTienda } from './repos';
import type { Venta, DocumentoDee } from '../types';

// Genera CUFE con SHA-384 (sandbox) — hash de los campos clave del DEE.
async function sha384(texto: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-384', new TextEncoder().encode(texto));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback simple si no hay subtle crypto.
  let h = 0;
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(96, '0');
}

function xmlDee(venta: Venta, tiendaNombre: string, nit: string, cufe: string): string {
  const items = venta.items
    .map(
      (it, i) => `    <det nro="${i + 1}">
      <nombre>${escapeXml(it.nombre)}</nombre>
      <cantidad>${it.cantidad}</cantidad>
      <precioUnitario>${it.precioUnit}</precioUnitario>
      <total>${it.precioUnit * it.cantidad}</total>
    </det>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<DocumentoEquivalentePOS ambiente="2" version="1.0">
  <Emisor>
    <RazonSocial>${escapeXml(tiendaNombre)}</RazonSocial>
    <NIT>${escapeXml(nit)}</NIT>
  </Emisor>
  <Encabezado>
    <Fecha>${new Date(venta.creadaEn).toISOString()}</Fecha>
    <CUFE>${cufe}</CUFE>
    <Total>${venta.total}</Total>
  </Encabezado>
  <Detalles>
${items}
  </Detalles>
</DocumentoEquivalentePOS>`;
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]!));
}

export async function generarDee(venta: Venta): Promise<DocumentoDee | null> {
  const tienda = await getTienda();
  if (!tienda || tienda.regimen !== 'obligado_facturar') return null; // opcional si no obligado
  const cufeBase = `${tienda.nit ?? 'SIN-NIT'}|${venta.id}|${venta.total}|${venta.creadaEn}`;
  const cufe = await sha384(cufeBase);
  const xml = xmlDee(venta, tienda.nombre, tienda.nit ?? 'SIN-NIT', cufe);
  const doc: DocumentoDee = {
    id: uid(),
    ventaId: venta.id,
    cufe,
    xml,
    estado: 'pendiente',
    ambiente: 'sandbox',
    intentos: 0,
    creadoEn: Date.now(),
  };
  await db.dee.put(doc);
  await encolar('dee', doc);
  // Simulación: el "proveedor tecnológico" confirma transmisión a los ~2.5s.
  setTimeout(async () => {
    await db.dee.update(doc.id, { estado: 'enviado', enviadoEn: Date.now() });
  }, 2500);
  return doc;
}

export async function anularDee(ventaId: string): Promise<void> {
  const doc = await db.dee.where('ventaId').equals(ventaId).first();
  if (!doc) return;
  await db.dee.update(doc.id, { estado: 'anulado' });
  await encolar('dee_anulacion', { ventaId, cufe: doc.cufe });
}

export async function listarDee(): Promise<DocumentoDee[]> {
  return db.dee.orderBy('creadoEn').reverse().toArray();
}

// Genera un DEE de comprobante a pedido del cliente aunque no sea obligado.
export async function comprobantePara(venta: Venta): Promise<DocumentoDee> {
  const tienda = await getTienda();
  const cufeBase = `${tienda?.nit ?? 'SIN-NIT'}|${venta.id}|${venta.total}|${venta.creadaEn}`;
  const cufe = await sha384(cufeBase);
  const xml = xmlDee(venta, tienda?.nombre ?? 'Tienda', tienda?.nit ?? 'SIN-NIT', cufe);
  let doc = await db.dee.where('ventaId').equals(venta.id).first();
  if (!doc) {
    doc = {
      id: uid(),
      ventaId: venta.id,
      cufe,
      xml,
      estado: 'enviado',
      ambiente: 'sandbox',
      intentos: 0,
      creadoEn: Date.now(),
      enviadoEn: Date.now(),
    };
    await db.dee.put(doc);
  }
  return doc;
}
