-- ============================================================
-- TiendAPP POS — Migración 002: índices de FK y de consulta
-- ------------------------------------------------------------
-- Idempotente (create index if not exists). Mejora joins por FK y los
-- reportes por fecha que hace la app. Seguro de correr varias veces.
-- ============================================================

-- sale_items: se consulta siempre por la venta padre.
create index if not exists idx_sale_items_sale on sale_items (sale_id);

-- payments: cierre de caja por tienda/fecha y conciliación por venta.
create index if not exists idx_payments_store_fecha on payments (store_id, creado_en);
create index if not exists idx_payments_sale on payments (sale_id);

-- credit_entries: historial del cliente y cartera por tienda/fecha.
create index if not exists idx_credit_entries_customer_fecha on credit_entries (customer_id, creado_en);
create index if not exists idx_credit_entries_store_fecha on credit_entries (store_id, creado_en);

-- inventory_moves: kardex por producto y movimientos por tienda/fecha.
create index if not exists idx_inv_moves_product_fecha on inventory_moves (store_product_id, creado_en);
create index if not exists idx_inv_moves_store_fecha on inventory_moves (store_id, creado_en);

-- dee_documents: la cola DIAN solo mira los pendientes (índice parcial).
create index if not exists idx_dee_pendientes on dee_documents (estado) where estado = 'pendiente';
