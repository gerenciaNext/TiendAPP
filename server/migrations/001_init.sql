-- ============================================================
-- TiendAPP POS — Esquema inicial (Postgres)
-- Programa Nacional de Digitalización del Comercio de Barrio
-- ============================================================
-- Idempotente: se puede correr varias veces sin romper.

create extension if not exists "pgcrypto";

-- ---------- Tiendas ----------
create table if not exists stores (
  id            uuid primary key default gen_random_uuid(),
  nombre        text not null,
  dueno         text not null,
  telefono      text unique not null,
  municipio     text,
  regimen       text not null default 'no_responsable_iva', -- no_responsable_iva | obligado_facturar
  nit           text,
  pin           text,                 -- PIN 4 dígitos opcional (hash en producción)
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- ---------- Catálogo nacional de productos ----------
create table if not exists products (
  id            text primary key,     -- sku interno (ej: 'COCA-PERS-400', 'BARRIO-CIG-UND')
  ean           text,                 -- código de barras conocido (puede ser null)
  nombre        text not null,
  marca         text,
  presentacion  text,                 -- 'Personal 400ml', 'Paca x12', etc.
  categoria     text not null,
  precio_sugerido integer,            -- COP, sin decimales
  unidad        text not null default 'unidad', -- unidad | libra | granel | paca
  pack_de       text,                 -- sku del producto base si es una paca
  pack_unidades integer,              -- cuántas unidades trae la paca
  es_barrio     boolean not null default false,
  creado_en     timestamptz not null default now()
);
create index if not exists idx_products_categoria on products (categoria);
create index if not exists idx_products_ean on products (ean);

-- ---------- Productos activos de cada tienda ----------
create table if not exists store_products (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references stores(id) on delete cascade,
  product_id    text references products(id),
  nombre        text not null,        -- copia editable por el tendero
  categoria     text,
  ean           text,
  precio        integer not null,     -- precio de venta del tendero (COP)
  precio_compra integer,
  stock         integer not null default 0,
  umbral_bajo   integer,              -- avisar cuando queden X
  foto          text,
  activo        boolean not null default true,
  fijado        boolean not null default false, -- producto fijado en frecuentes
  ventas_4sem   integer not null default 0,     -- soporte alerta media móvil
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index if not exists idx_store_products_store on store_products (store_id);

-- ---------- Ventas ----------
create table if not exists sales (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references stores(id) on delete cascade,
  total         integer not null,
  descuento     integer not null default 0,
  anulada       boolean not null default false,
  motivo_anulacion text,
  hecha_por     text not null default 'dueno',  -- dueno | ayudante
  creada_en     timestamptz not null default now()
);
create index if not exists idx_sales_store_fecha on sales (store_id, creada_en);

create table if not exists sale_items (
  id            uuid primary key default gen_random_uuid(),
  sale_id       uuid not null references sales(id) on delete cascade,
  product_id    text,
  nombre        text not null,
  cantidad      integer not null,
  precio_unit   integer not null,
  subtotal      integer not null
);

create table if not exists payments (
  id            uuid primary key default gen_random_uuid(),
  sale_id       uuid references sales(id) on delete cascade,
  store_id      uuid not null references stores(id) on delete cascade,
  metodo        text not null,        -- efectivo | qr | tarjeta | fiado
  monto         integer not null,
  detalle       text,                 -- 'Nequi', 'Daviplata', etc.
  recibido      integer,              -- efectivo entregado
  cambio        integer,
  creado_en     timestamptz not null default now()
);

-- ---------- Fiado ----------
create table if not exists credit_customers (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references stores(id) on delete cascade,
  nombre        text not null,        -- apodo o nombre
  telefono      text,
  foto          text,
  saldo         integer not null default 0,
  ultima_actividad timestamptz not null default now(),
  creado_en     timestamptz not null default now()
);
create index if not exists idx_credit_customers_store on credit_customers (store_id);

create table if not exists credit_entries (
  id            uuid primary key default gen_random_uuid(),
  customer_id   uuid not null references credit_customers(id) on delete cascade,
  store_id      uuid not null references stores(id) on delete cascade,
  tipo          text not null,        -- fiado | abono | ajuste
  monto         integer not null,     -- positivo aumenta deuda, negativo la baja
  metodo        text,                 -- efectivo | qr (para abonos)
  motivo        text,                 -- para ajustes
  sale_id       uuid references sales(id),
  creado_en     timestamptz not null default now()
);

-- ---------- Inventario ----------
create table if not exists inventory_moves (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references stores(id) on delete cascade,
  store_product_id uuid references store_products(id) on delete cascade,
  tipo          text not null,        -- venta | anulacion | recepcion | ajuste
  cantidad      integer not null,     -- positivo entra, negativo sale
  motivo        text,
  creado_en     timestamptz not null default now()
);

-- ---------- Proveedores ----------
create table if not exists suppliers (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references stores(id) on delete cascade,
  nombre        text not null,
  empresa       text,
  telefono      text,
  foto          text,
  dia_pedido    integer,              -- 0=domingo .. 6=sábado
  creado_en     timestamptz not null default now()
);

create table if not exists supplier_orders (
  id            uuid primary key default gen_random_uuid(),
  supplier_id   uuid references suppliers(id) on delete cascade,
  store_id      uuid not null references stores(id) on delete cascade,
  items         jsonb not null default '[]'::jsonb,
  total_estimado integer not null default 0,
  estado        text not null default 'enviado', -- enviado | recibido | pagado
  creado_en     timestamptz not null default now()
);

-- ---------- DIAN / DEE ----------
create table if not exists dee_documents (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references stores(id) on delete cascade,
  sale_id       uuid references sales(id) on delete cascade,
  cufe          text not null,        -- hash SHA-384 (sandbox)
  xml           text not null,
  estado        text not null default 'pendiente', -- pendiente | enviado | anulado
  ambiente      text not null default 'sandbox',
  intentos      integer not null default 0,
  creado_en     timestamptz not null default now(),
  enviado_en    timestamptz
);

-- ---------- Sincronización (outbox) ----------
create table if not exists sync_ops (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid references stores(id) on delete cascade,
  op_id         text not null,        -- id idempotente generado en el cliente
  tipo          text not null,        -- venta | abono | fiado | ajuste | ...
  payload       jsonb not null,
  recibido_en   timestamptz not null default now(),
  unique (op_id)
);

-- ---------- Enlace familiar (modo Camilo) ----------
create table if not exists family_links (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references stores(id) on delete cascade,
  token         text unique not null,
  expira_en     timestamptz not null,
  revocado      boolean not null default false,
  creado_en     timestamptz not null default now()
);
