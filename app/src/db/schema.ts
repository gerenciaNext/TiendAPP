import Dexie, { type Table } from 'dexie';
import type {
  Tienda,
  ProductoTienda,
  Venta,
  ClienteFiado,
  MovimientoFiado,
  MovimientoInventario,
  Proveedor,
  PedidoProveedor,
  DocumentoDee,
  OpSync,
  CierreCaja,
  Ajuste,
} from '../types';

// Base local offline-first (IndexedDB vía Dexie). Espejo del esquema Postgres.
export class TiendAppDB extends Dexie {
  tiendas!: Table<Tienda, string>;
  productos!: Table<ProductoTienda, string>;
  ventas!: Table<Venta, string>;
  clientes!: Table<ClienteFiado, string>;
  movFiado!: Table<MovimientoFiado, string>;
  movInventario!: Table<MovimientoInventario, string>;
  proveedores!: Table<Proveedor, string>;
  pedidos!: Table<PedidoProveedor, string>;
  dee!: Table<DocumentoDee, string>;
  sync!: Table<OpSync, string>;
  cierres!: Table<CierreCaja, string>;
  ajustes!: Table<Ajuste, string>;

  constructor() {
    super('tiendapp');
    this.version(1).stores({
      tiendas: 'id, telefono',
      productos: 'id, productId, ean, categoria, nombre, activo, fijado, stock',
      ventas: 'id, diaClave, creadaEn, anulada, clienteFiadoId, esPrueba',
      clientes: 'id, nombre, saldo, ultimaActividad',
      movFiado: 'id, clienteId, tipo, creadoEn',
      movInventario: 'id, productoTiendaId, tipo, creadoEn',
      proveedores: 'id, nombre',
      pedidos: 'id, proveedorId, estado, creadoEn',
      dee: 'id, ventaId, estado, creadoEn',
      sync: 'id, estado, proximoIntento, creadoEn',
      cierres: 'id, diaClave',
      ajustes: 'clave',
    });
  }
}

export const db = new TiendAppDB();
