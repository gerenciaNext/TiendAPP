-- ============================================================
-- 003_imagen.sql — Imagen de producto (Open Food Facts / cache local)
-- Idempotente. La PWA es la fuente de verdad offline; esta columna permite
-- que el catálogo y los productos sincronizados lleven su imagen.
-- ============================================================
alter table products add column if not exists imagen text;
alter table store_products add column if not exists imagen text;
