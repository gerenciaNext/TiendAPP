// ============================================================
// proyeccion.ts — Proyecta las operaciones del outbox del cliente a las
// tablas de dominio en Postgres, de forma IDEMPOTENTE.
// ------------------------------------------------------------
// Claves de la idempotencia:
//  - Toda la proyección corre dentro de la MISMA transacción que el registro
//    en `sync_ops`, y SOLO se ejecuta cuando el `op_id` es nuevo (ver index.ts).
//    Así, reintentar una op ya vista (reconexión tras modo avión, F-06/F-07)
//    nunca duplica ventas, fiados ni inventario.
//  - Los ids de venta/cliente/movimiento/producto los acuña el cliente (UUID).
//    Insertamos con `on conflict (id) do nothing/do update`, lo que da una
//    segunda red de seguridad aunque la op llegue dos veces.
//  - El PIN de la tienda se guarda hasheado (argon2), nunca en claro.
// Todo corre dentro de dbSafe en index.ts, así que si la BD está caída no
// rompe nada: la operación igual se reintenta luego desde el outbox del cliente.
// ============================================================
import type { PoolClient } from 'pg';
import { hashPin } from './seguridad.ts';

let storeIdCache: string | null = null;

/** Permite invalidar la caché del store_id (p.ej. tras alta/edición de tienda). */
export function invalidarStoreIdCache(): void {
  storeIdCache = null;
}

/** Resuelve el store_id de trabajo (la tienda más antigua). null si no hay. */
async function resolverStoreId(c: PoolClient): Promise<string | null> {
  if (storeIdCache) return storeIdCache;
  const r = await c.query('select id from stores order by creado_en asc limit 1');
  storeIdCache = r.rows[0]?.id ?? null;
  return storeIdCache;
}

// ------------------------------------------------------------ Ventas
interface VentaPayload {
  id: string;
  total: number;
  descuento?: number;
  anulada?: boolean;
  motivoAnulacion?: string;
  hechaPor?: string;
  creadaEn?: number;
  items?: Array<{ productId?: string | null; nombre: string; cantidad: number; precioUnit: number }>;
  pagos?: Array<{ metodo: string; monto: number; detalle?: string; recibido?: number; cambio?: number }>;
}

/** Proyecta una venta (idempotente por sales.id acuñado en el cliente). */
async function proyectarVenta(c: PoolClient, p: VentaPayload): Promise<void> {
  const storeId = await resolverStoreId(c);
  if (!storeId || !p?.id) return;
  const ins = await c.query(
    `insert into sales (id, store_id, total, descuento, anulada, motivo_anulacion, hecha_por, creada_en)
     values ($1,$2,$3,$4,$5,$6,$7, to_timestamp($8/1000.0))
     on conflict (id) do nothing
     returning id`,
    [p.id, storeId, p.total ?? 0, p.descuento ?? 0, !!p.anulada, p.motivoAnulacion ?? null,
      p.hechaPor ?? 'dueno', p.creadaEn ?? Date.now()],
  );
  // Solo si la venta es NUEVA insertamos sus líneas y pagos (idempotencia).
  if (ins.rowCount) {
    for (const it of p.items ?? []) {
      await c.query(
        `insert into sale_items (sale_id, product_id, nombre, cantidad, precio_unit, subtotal)
         values ($1,$2,$3,$4,$5,$6)`,
        [p.id, it.productId ?? null, it.nombre, it.cantidad, it.precioUnit, it.precioUnit * it.cantidad],
      );
    }
    for (const pg of p.pagos ?? []) {
      await c.query(
        `insert into payments (sale_id, store_id, metodo, monto, detalle, recibido, cambio)
         values ($1,$2,$3,$4,$5,$6,$7)`,
        [p.id, storeId, pg.metodo, pg.monto, pg.detalle ?? null, pg.recibido ?? null, pg.cambio ?? null],
      );
    }
  }
}

/** Marca una venta como anulada (idempotente). */
async function proyectarAnulacion(c: PoolClient, p: { ventaId?: string; motivo?: string }): Promise<void> {
  if (!p?.ventaId) return;
  await c.query(
    'update sales set anulada = true, motivo_anulacion = $2 where id = $1',
    [p.ventaId, p.motivo ?? 'Deshacer'],
  );
}

// ------------------------------------------------------------ Tienda
/** Proyecta/actualiza la tienda. El PIN se almacena hasheado (argon2id). */
async function proyectarTienda(c: PoolClient, t: any): Promise<void> {
  if (!t?.telefono) return;
  const pinHash = t.pin ? await hashPin(String(t.pin)) : null;
  await c.query(
    `insert into stores (nombre, dueno, telefono, municipio, regimen, nit, pin)
     values ($1,$2,$3,$4,$5,$6,$7)
     on conflict (telefono) do update set
       nombre = excluded.nombre, dueno = excluded.dueno, municipio = excluded.municipio,
       regimen = excluded.regimen, nit = excluded.nit,
       pin = coalesce(excluded.pin, stores.pin), actualizado_en = now()`,
    [t.nombre ?? 'Mi tienda', t.dueno ?? '', t.telefono, t.municipio ?? null,
      t.regimen ?? 'no_responsable_iva', t.nit ?? null, pinHash],
  );
  storeIdCache = null; // refrescar por si cambió la tienda
}

// ------------------------------------------------------------ Fiado
interface ClientePayload {
  id: string;
  nombre?: string;
  telefono?: string | null;
  foto?: string | null;
  saldo?: number;
  ultimaActividad?: number;
  creadoEn?: number;
}

/** Proyecta/actualiza un cliente de fiado. El saldo lo gobiernan los movimientos. */
async function proyectarCliente(c: PoolClient, p: ClientePayload): Promise<void> {
  const storeId = await resolverStoreId(c);
  if (!storeId || !p?.id) return;
  // saldo solo se fija en el INSERT; en conflicto NO se toca (lo manejan los
  // movimientos de fiado para no pisar deuda ya proyectada).
  await c.query(
    `insert into credit_customers (id, store_id, nombre, telefono, foto, saldo, ultima_actividad, creado_en)
     values ($1,$2,$3,$4,$5,$6, to_timestamp($7/1000.0), to_timestamp($8/1000.0))
     on conflict (id) do update set
       nombre = excluded.nombre,
       telefono = excluded.telefono,
       foto = excluded.foto,
       ultima_actividad = greatest(credit_customers.ultima_actividad, excluded.ultima_actividad)`,
    [p.id, storeId, p.nombre ?? 'Cliente', p.telefono ?? null, p.foto ?? null,
      p.saldo ?? 0, p.ultimaActividad ?? Date.now(), p.creadoEn ?? Date.now()],
  );
}

interface MovFiadoPayload {
  id: string;
  clienteId: string;
  tipo: 'fiado' | 'abono' | 'ajuste';
  monto: number; // ya viene firmado: + sube deuda, - la baja
  metodo?: string;
  motivo?: string;
  ventaId?: string | null;
  creadoEn?: number;
}

/**
 * Proyecta un movimiento de fiado (fiado/abono/ajuste) y actualiza el saldo.
 * Idempotente y tolerante al orden:
 *  - Si el movimiento ya fue "deshecho" (existe una op fiado_mov_borrar con su
 *    id en sync_ops), se ignora aunque llegue después del borrado.
 *  - El asiento se inserta con `on conflict (id) do nothing`; el saldo solo se
 *    ajusta cuando el asiento es NUEVO, así reintentar no duplica.
 */
async function proyectarFiadoMov(c: PoolClient, p: MovFiadoPayload): Promise<void> {
  const storeId = await resolverStoreId(c);
  if (!storeId || !p?.id || !p?.clienteId) return;

  // Tombstone: si ya llegó (o llega en el mismo lote) el borrado de este
  // movimiento, no lo apliquemos nunca (evita un asiento huérfano si el
  // borrado se sincroniza antes que el alta).
  const borrado = await c.query(
    `select 1 from sync_ops where tipo = 'fiado_mov_borrar' and payload->>'movId' = $1 limit 1`,
    [p.id],
  );
  if (borrado.rowCount) return;

  // Asegura el cliente (stub) por si el movimiento llega antes que el alta.
  await c.query(
    `insert into credit_customers (id, store_id, nombre) values ($1,$2,'Cliente')
     on conflict (id) do nothing`,
    [p.clienteId, storeId],
  );

  const ins = await c.query(
    `insert into credit_entries (id, customer_id, store_id, tipo, monto, metodo, motivo, sale_id, creado_en)
     values ($1,$2,$3,$4,$5,$6,$7,(select id from sales where id = $8), to_timestamp($9/1000.0))
     on conflict (id) do nothing
     returning id`,
    [p.id, p.clienteId, storeId, p.tipo, p.monto ?? 0, p.metodo ?? null, p.motivo ?? null,
      p.ventaId ?? null, p.creadoEn ?? Date.now()],
  );

  if (ins.rowCount) {
    await c.query(
      `update credit_customers
          set saldo = greatest(0, saldo + $2),
              ultima_actividad = greatest(ultima_actividad, to_timestamp($3/1000.0))
        where id = $1`,
      [p.clienteId, p.monto ?? 0, p.creadoEn ?? Date.now()],
    );
  }
}

/** Deshace un movimiento de fiado recién creado: revierte el saldo y borra el asiento. */
async function proyectarFiadoMovBorrar(c: PoolClient, p: { movId?: string; clienteId?: string }): Promise<void> {
  if (!p?.movId) return;
  const r = await c.query('select customer_id, monto from credit_entries where id = $1', [p.movId]);
  if (!r.rowCount) return; // ya borrado o nunca proyectado: nada que hacer (idempotente)
  const { customer_id, monto } = r.rows[0] as { customer_id: string; monto: number };
  await c.query(
    'update credit_customers set saldo = greatest(0, saldo - $2) where id = $1',
    [customer_id, monto],
  );
  await c.query('delete from credit_entries where id = $1', [p.movId]);
}

// ------------------------------------------------------------ Inventario / productos
interface ProductoPayload {
  id: string;
  productId?: string | null;
  nombre: string;
  categoria?: string | null;
  ean?: string | null;
  precio: number;
  precioCompra?: number | null;
  stock?: number;
  umbralBajo?: number | null;
  foto?: string | null;
  activo?: boolean;
  fijado?: boolean;
  ventas4sem?: number;
}

/** Proyecta un producto activado/creado/editado de la tienda (idempotente por id). */
async function proyectarProducto(c: PoolClient, p: ProductoPayload): Promise<void> {
  const storeId = await resolverStoreId(c);
  if (!storeId || !p?.id) return;
  // product_id debe existir en el catálogo o ser null (respeta la FK).
  let productId: string | null = p.productId ?? null;
  if (productId) {
    const ok = await c.query('select 1 from products where id = $1', [productId]);
    if (!ok.rowCount) productId = null;
  }
  await c.query(
    `insert into store_products
       (id, store_id, product_id, nombre, categoria, ean, precio, precio_compra, stock,
        umbral_bajo, foto, activo, fijado, ventas_4sem, actualizado_en)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, now())
     on conflict (id) do update set
       product_id = excluded.product_id, nombre = excluded.nombre, categoria = excluded.categoria,
       ean = excluded.ean, precio = excluded.precio, precio_compra = excluded.precio_compra,
       stock = excluded.stock, umbral_bajo = excluded.umbral_bajo, foto = excluded.foto,
       activo = excluded.activo, fijado = excluded.fijado, ventas_4sem = excluded.ventas_4sem,
       actualizado_en = now()`,
    [p.id, storeId, productId, p.nombre, p.categoria ?? null, p.ean ?? null, p.precio ?? 0,
      p.precioCompra ?? null, p.stock ?? 0, p.umbralBajo ?? null, p.foto ?? null,
      p.activo ?? true, p.fijado ?? false, p.ventas4sem ?? 0],
  );
}

/** Actualiza el precio de un producto (idempotente: valor absoluto). */
async function proyectarProductoPrecio(c: PoolClient, p: { id?: string; precio?: number }): Promise<void> {
  if (!p?.id || p.precio == null) return;
  await c.query(
    'update store_products set precio = $2, actualizado_en = now() where id = $1',
    [p.id, p.precio],
  );
}

/** Ajuste de stock: fija el stock al valor absoluto del cliente (idempotente). */
async function proyectarAjusteInventario(
  c: PoolClient,
  p: { id?: string; nuevoStock?: number; motivo?: string },
): Promise<void> {
  if (!p?.id || p.nuevoStock == null) return;
  await c.query(
    'update store_products set stock = $2, actualizado_en = now() where id = $1',
    [p.id, p.nuevoStock],
  );
}

/**
 * Recepción de mercancía: suma unidades al stock. Es ADITIVO, así que su
 * idempotencia depende del gate por `op_id` nuevo en index.ts (una op ya vista
 * no se reproyecta).
 */
async function proyectarRecepcion(c: PoolClient, p: { id?: string; unidades?: number }): Promise<void> {
  if (!p?.id || !p.unidades) return;
  await c.query(
    'update store_products set stock = stock + $2, actualizado_en = now() where id = $1',
    [p.id, p.unidades],
  );
}

/**
 * Despacha una operación del outbox a su proyección de dominio.
 * SE INVOCA SOLO PARA op_id NUEVOS (ver index.ts), dentro de una transacción.
 * Tipos no contemplados se ignoran (siguen guardados en sync_ops).
 */
export async function proyectarOperacion(c: PoolClient, tipo: string, payload: unknown): Promise<void> {
  switch (tipo) {
    case 'venta':
      await proyectarVenta(c, payload as VentaPayload);
      break;
    case 'anulacion':
      await proyectarAnulacion(c, payload as any);
      break;
    case 'tienda':
      await proyectarTienda(c, payload);
      break;
    case 'cliente':
      await proyectarCliente(c, payload as ClientePayload);
      break;
    case 'fiado_mov':
      await proyectarFiadoMov(c, payload as MovFiadoPayload);
      break;
    case 'fiado_mov_borrar':
      await proyectarFiadoMovBorrar(c, payload as any);
      break;
    case 'producto':
      await proyectarProducto(c, payload as ProductoPayload);
      break;
    case 'producto_precio':
      await proyectarProductoPrecio(c, payload as any);
      break;
    case 'ajuste_inventario':
      await proyectarAjusteInventario(c, payload as any);
      break;
    case 'recepcion':
      await proyectarRecepcion(c, payload as any);
      break;
    default:
      break; // otros tipos (cierre, dee, proveedor, pedido...): solo quedan en sync_ops
  }
}
