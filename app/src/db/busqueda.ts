import Fuse from 'fuse.js';
import { db } from './schema';
import { CATALOGO } from './repos';
import type { ProductoTienda, ProductoCatalogo } from '../types';

export interface ResultadoBusqueda {
  tipo: 'tienda' | 'catalogo';
  productoTienda?: ProductoTienda;
  catalogo?: ProductoCatalogo;
  nombre: string;
  precio: number | null;
  imagen?: string | null;
  ean?: string | null;
  categoria?: string | null;
}

// Búsqueda fuzzy offline (Fuse.js). Primero productos activos de la tienda,
// después el catálogo nacional (RF-VEN-03).
export async function buscar(q: string): Promise<ResultadoBusqueda[]> {
  const query = q.trim();
  if (query.length < 2) return [];

  const activos = await db.productos.filter((p) => p.activo).toArray();
  const fuseTienda = new Fuse(activos, {
    keys: ['nombre', 'categoria'],
    threshold: 0.45,
    ignoreLocation: true,
  });
  const resTienda: ResultadoBusqueda[] = fuseTienda.search(query).slice(0, 8).map((r) => ({
    tipo: 'tienda',
    productoTienda: r.item,
    nombre: r.item.nombre,
    precio: r.item.precio,
    imagen: r.item.imagen ?? null,
    ean: r.item.ean ?? null,
    categoria: r.item.categoria ?? null,
  }));

  const idsActivos = new Set(activos.map((a) => a.productId));
  const catalogoFiltrado = CATALOGO.filter((c) => !idsActivos.has(c.id) && !c.es_barrio);
  const fuseCat = new Fuse(catalogoFiltrado, {
    keys: ['nombre', 'marca', 'categoria'],
    threshold: 0.4,
    ignoreLocation: true,
  });
  const resCat: ResultadoBusqueda[] = fuseCat.search(query).slice(0, 8).map((r) => ({
    tipo: 'catalogo',
    catalogo: r.item,
    nombre: r.item.nombre,
    precio: r.item.precio_sugerido,
    imagen: r.item.imagen ?? null,
    ean: r.item.ean ?? null,
    categoria: r.item.categoria ?? null,
  }));

  return [...resTienda, ...resCat];
}
