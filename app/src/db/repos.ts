import { db } from './schema';
import { uid } from '../lib/id';
import { encolar } from './sync';
import catalogoRaw from '../data/catalogo.json';
import { imagenPorEan } from '../lib/imagenes';
import type { Tienda, ProductoCatalogo, ProductoTienda } from '../types';

// Catálogo nacional enriquecido con la imagen cacheada por EAN (offline).
export const CATALOGO: ProductoCatalogo[] = (catalogoRaw as ProductoCatalogo[]).map((c) => ({
  ...c,
  imagen: c.imagen ?? imagenPorEan(c.ean),
}));

// ----------------------- TIENDA / AJUSTES -----------------------
export async function getTienda(): Promise<Tienda | undefined> {
  const all = await db.tiendas.toArray();
  return all[0];
}

export async function guardarTienda(t: Tienda): Promise<void> {
  await db.tiendas.put(t);
  await encolar('tienda', t);
}

export async function getAjuste<T = unknown>(clave: string, def: T): Promise<T> {
  const a = await db.ajustes.get(clave);
  return a ? (a.valor as T) : def;
}
export async function setAjuste(clave: string, valor: unknown): Promise<void> {
  await db.ajustes.put({ clave, valor });
}

// ----------------------- INVENTARIO -----------------------
export async function listarProductos(): Promise<ProductoTienda[]> {
  return db.productos.toArray();
}

export async function productosActivos(): Promise<ProductoTienda[]> {
  return db.productos.filter((p) => p.activo).toArray();
}

export async function getProducto(id: string): Promise<ProductoTienda | undefined> {
  return db.productos.get(id);
}

// Activa un producto del catálogo en la tienda (onboarding modo Spotify).
export async function activarDelCatalogo(
  cat: ProductoCatalogo,
  precio: number,
  stock = 0,
): Promise<ProductoTienda> {
  const existente = await db.productos.where('productId').equals(cat.id).first();
  if (existente) {
    await db.productos.update(existente.id, { activo: true, precio });
    return { ...existente, activo: true, precio };
  }
  const p: ProductoTienda = {
    id: uid(),
    productId: cat.id,
    nombre: cat.nombre,
    categoria: cat.categoria,
    ean: cat.ean,
    precio,
    stock,
    imagen: cat.imagen ?? imagenPorEan(cat.ean),
    activo: true,
    fijado: false,
    ventas4sem: 0,
    packUnidades: cat.pack_unidades,
    actualizadoEn: Date.now(),
  };
  await db.productos.put(p);
  await encolar('producto', p);
  return p;
}

export async function crearProducto(data: Partial<ProductoTienda> & { nombre: string; precio: number }): Promise<ProductoTienda> {
  const p: ProductoTienda = {
    id: uid(),
    productId: data.productId ?? null,
    nombre: data.nombre,
    categoria: data.categoria ?? 'Varios',
    ean: data.ean ?? null,
    precio: data.precio,
    precioCompra: data.precioCompra ?? null,
    stock: data.stock ?? 0,
    umbralBajo: data.umbralBajo ?? null,
    foto: data.foto ?? null,
    imagen: data.imagen ?? (data.ean ? imagenPorEan(data.ean) : null),
    activo: true,
    fijado: false,
    ventas4sem: 0,
    packUnidades: data.packUnidades ?? null,
    actualizadoEn: Date.now(),
  };
  await db.productos.put(p);
  await encolar('producto', p);
  return p;
}

export async function actualizarPrecio(id: string, precio: number): Promise<void> {
  await db.productos.update(id, { precio, actualizadoEn: Date.now() });
  await encolar('producto_precio', { id, precio });
}

export async function ajustarStock(id: string, nuevoStock: number, motivo: string): Promise<void> {
  const p = await db.productos.get(id);
  if (!p) return;
  const diff = nuevoStock - p.stock;
  await db.productos.update(id, { stock: nuevoStock, actualizadoEn: Date.now() });
  await db.movInventario.add({
    id: uid(),
    productoTiendaId: id,
    tipo: 'ajuste',
    cantidad: diff,
    motivo,
    creadoEn: Date.now(),
  });
  await encolar('ajuste_inventario', { id, nuevoStock, motivo, diff });
}

export async function recibirMercancia(id: string, unidades: number): Promise<void> {
  const p = await db.productos.get(id);
  if (!p) return;
  await db.productos.update(id, { stock: p.stock + unidades, actualizadoEn: Date.now() });
  await db.movInventario.add({
    id: uid(),
    productoTiendaId: id,
    tipo: 'recepcion',
    cantidad: unidades,
    creadoEn: Date.now(),
  });
  await encolar('recepcion', { id, unidades });
}

// Producto por agotarse: stock < 2 semanas de venta promedio (media móvil 4 sem).
export function porAgotarse(p: ProductoTienda): boolean {
  const ventaSemanal = p.ventas4sem / 4;
  const umbralCalc = Math.max(3, Math.ceil(ventaSemanal * 2));
  const umbral = p.umbralBajo ?? umbralCalc;
  return p.stock <= umbral;
}

export async function buscarPorEan(ean: string): Promise<ProductoTienda | undefined> {
  return db.productos.where('ean').equals(ean).first();
}

export function catalogoPorEan(ean: string): ProductoCatalogo | undefined {
  return CATALOGO.find((c) => c.ean === ean);
}

// Productos frecuentes para la grilla principal (RF-VEN-02).
// Fijados primero, luego por ventas de últimas 4 semanas; rellena con activos.
export async function frecuentes(n = 16): Promise<ProductoTienda[]> {
  const activos = (await db.productos.filter((p) => p.activo).toArray()).filter((p) => !esOtro(p));
  const ordenados = activos.sort((a, b) => {
    if (a.fijado !== b.fijado) return a.fijado ? -1 : 1;
    return b.ventas4sem - a.ventas4sem;
  });
  return ordenados.slice(0, n);
}

export function esOtro(p: ProductoTienda): boolean {
  return p.productId === 'BARRIO-OTRO';
}

export async function fijarProducto(id: string, fijado: boolean): Promise<void> {
  await db.productos.update(id, { fijado });
}

export const CATEGORIAS = Array.from(new Set(CATALOGO.map((c) => c.categoria)));
