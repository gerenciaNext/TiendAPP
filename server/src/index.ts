import Fastify from 'fastify';
import cors from '@fastify/cors';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { config } from 'dotenv';
import { pool, ping } from './db.ts';
import { registrarRutasGcp, gcpConfigurado } from './gcp.ts';
import { proyectarOperacion } from './proyeccion.ts';

config();
const __dirname = dirname(fileURLToPath(import.meta.url));

// bodyLimit alto: las fotos del cuaderno/comprobante viajan en base64 (JSON).
const app = Fastify({ logger: false, bodyLimit: 20 * 1024 * 1024 });
await app.register(cors, { origin: true });
await registrarRutasGcp(app);

// Estado de la BD: si Postgres no responde, el API degrada con elegancia
// (la PWA funciona 100% offline igual).
let dbOk = false;
ping().then((r) => {
  dbOk = r.ok;
  if (r.ok) console.log('✅ Postgres conectado:', r.now);
  else console.warn('⚠️  Postgres no disponible (modo degradado):', r.error);
});

async function dbSafe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (e: any) {
    console.warn('DB op falló (degradado):', e?.message ?? e);
    return fallback;
  }
}

// ---------------- salud ----------------
app.get('/salud', async () => ({ ok: true, db: dbOk, hora: new Date().toISOString() }));

// ---------------- catálogo ----------------
interface ProdCat {
  id: string; ean: string | null; nombre: string; marca: string | null;
  categoria: string; imagen?: string | null; [k: string]: unknown;
}
let catalogoCache: ProdCat[] | null = null;
let imagenesCache: Record<string, string> | null = null;

function imagenesMap(): Record<string, string> {
  if (!imagenesCache) {
    try {
      const p = join(__dirname, '..', '..', 'app', 'src', 'data', 'imagenes.json');
      imagenesCache = JSON.parse(readFileSync(p, 'utf8'));
    } catch {
      imagenesCache = {};
    }
  }
  return imagenesCache ?? {};
}

function catalogo(): ProdCat[] {
  if (!catalogoCache) {
    try {
      const p = join(__dirname, '..', '..', 'app', 'src', 'data', 'catalogo.json');
      const base = JSON.parse(readFileSync(p, 'utf8')) as ProdCat[];
      const imgs = imagenesMap();
      // Enriquecer cada producto con su imagen cacheada (offline, OFF/ODbL).
      catalogoCache = base.map((c) => ({ ...c, imagen: c.ean ? imgs[c.ean] ?? null : null }));
    } catch {
      catalogoCache = [];
    }
  }
  return catalogoCache;
}
app.get('/catalogo', async () => ({ productos: catalogo() }));

// ---------------- producto por código de barras (autollenar al agregar) ----------------
// 1) catálogo nacional local (instantáneo, offline). 2) Open Food Facts (ODbL).
app.get('/producto/por-ean/:ean', async (req) => {
  const { ean } = req.params as { ean: string };
  const limpio = String(ean ?? '').replace(/[^\d]/g, '');
  if (!limpio) return { encontrado: false };

  const local = catalogo().find((c) => c.ean === limpio);
  if (local) {
    return {
      encontrado: true,
      fuente: 'catalogo',
      nombre: local.nombre,
      marca: local.marca ?? null,
      categoria: local.categoria ?? null,
      imagen: local.imagen ?? null,
    };
  }

  // Fallback online: Open Food Facts (atribución ODbL). Degrada sin internet.
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const url = `https://world.openfoodfacts.org/api/v2/product/${limpio}.json?fields=product_name,brands,image_front_small_url,image_small_url`;
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'TiendAPP/1.0 (POS Colombia)' },
    }).finally(() => clearTimeout(t));
    if (r.ok) {
      const j: any = await r.json();
      if (j?.status === 1 && j.product) {
        const nombre = (j.product.product_name ?? '').trim();
        if (nombre) {
          return {
            encontrado: true,
            fuente: 'openfoodfacts',
            nombre,
            marca: j.product.brands ?? null,
            categoria: null,
            imagen: j.product.image_front_small_url ?? j.product.image_small_url ?? null,
          };
        }
      }
    }
  } catch {
    /* sin internet: el cliente pedirá solo el precio */
  }
  return { encontrado: false };
});

// ---------------- sync (outbox del cliente) ----------------
app.post('/sync', async (req, reply) => {
  const body = req.body as { opId: string; tipo: string; payload: unknown };
  if (!body?.opId) return reply.code(400).send({ ok: false, error: 'opId requerido' });
  // Todo en UNA transacción: o se registra Y se proyecta, o nada (atomicidad).
  // La proyección solo corre cuando el op_id es NUEVO, así un reintento tras
  // modo avión (F-06/F-07) nunca duplica ventas, fiados ni inventario.
  const persistido = await dbSafe(async () => {
    const client = await pool.connect();
    try {
      await client.query('begin');
      const ins = await client.query(
        `insert into sync_ops (op_id, tipo, payload) values ($1, $2, $3)
         on conflict (op_id) do nothing
         returning id`,
        [body.opId, body.tipo, JSON.stringify(body.payload)],
      );
      if (ins.rowCount) {
        await proyectarOperacion(client, body.tipo, body.payload);
      }
      await client.query('commit');
      return true;
    } catch (e) {
      await client.query('rollback').catch(() => {});
      throw e;
    } finally {
      client.release();
    }
  }, false);
  if (persistido) dbOk = true;
  // Idempotente: siempre 200 para que el cliente marque enviado SOLO si persistió.
  // Si la BD estaba caída, persistido=false y el cliente reintenta (F-06).
  return { ok: true, recibido: body.opId, persistido };
});

// ---------------- pagos QR simulados ----------------
type EstadoPago = 'esperando' | 'pagado' | 'expirado';
interface Pago {
  id: string;
  monto: number;
  billetera?: string;
  cliente?: string;
  estado: EstadoPago;
  creado: number;
}
const pagos = new Map<string, Pago>();

app.post('/pago/crear', async (req) => {
  const b = req.body as { id: string; monto: number; billetera?: string };
  const pago: Pago = { id: b.id, monto: b.monto, billetera: b.billetera, estado: 'esperando', creado: Date.now() };
  pagos.set(b.id, pago);
  return { ok: true, pago };
});

app.get('/pago/estado/:id', async (req) => {
  const { id } = req.params as { id: string };
  const p = pagos.get(id);
  if (!p) return { ok: false, estado: 'desconocido' };
  return { ok: true, estado: p.estado, billetera: p.billetera, cliente: p.cliente };
});

// "Webhook" simulado: marca el pago como recibido.
app.post('/pago/confirmar/:id', async (req) => {
  const { id } = req.params as { id: string };
  const b = (req.body ?? {}) as { billetera?: string; cliente?: string };
  const p = pagos.get(id);
  if (!p) return { ok: false };
  p.estado = 'pagado';
  p.billetera = b.billetera ?? p.billetera ?? 'Nequi';
  p.cliente = b.cliente ?? 'Cliente';
  return { ok: true };
});

// Página simuladora de billetera (se abre al escanear el QR).
app.get('/pagar', async (req, reply) => {
  const q = req.query as { id?: string; monto?: string };
  const id = q.id ?? '';
  const monto = Number(q.monto ?? 0);
  if (id && !pagos.has(id)) pagos.set(id, { id, monto, estado: 'esperando', creado: Date.now() });
  const html = `<!doctype html><html lang="es-CO"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Pagar con billetera</title>
<style>body{font-family:system-ui;background:#0f56a6;color:#fff;margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center}
.c{background:#fff;color:#111;border-radius:20px;padding:28px;max-width:360px;width:90%;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.3)}
h1{font-size:22px;margin:0 0 6px}.m{font-size:44px;font-weight:800;margin:14px 0}
button{width:100%;min-height:64px;border:0;border-radius:16px;font-size:20px;font-weight:800;color:#fff;margin-top:10px}
.n{background:#5a189a}.d{background:#e30613}.b{background:#15803d}.ok{font-size:40px;color:#15803d;font-weight:800}</style></head>
<body><div class="c"><h1>Pago interoperable Bre-B</h1><div>Le están cobrando</div>
<div class="m">$${monto.toLocaleString('es-CO')}</div>
<div id="botones">
<button class="n" onclick="pagar('Nequi')">Pagar con Nequi</button>
<button class="d" onclick="pagar('Daviplata')">Pagar con Daviplata</button>
<button class="b" onclick="pagar('Bancolombia')">Pagar con Bancolombia</button>
</div>
<div id="listo" style="display:none"><div class="ok">✓ ¡Pago enviado!</div><p>Ya puede volver a la tienda.</p></div></div>
<script>
async function pagar(billetera){
  await fetch('/pago/confirmar/${id}',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({billetera:billetera,cliente:'Cliente del barrio'})});
  document.getElementById('botones').style.display='none';
  document.getElementById('listo').style.display='block';
}
</script></body></html>`;
  reply.type('text/html').send(html);
});

// ---------------- DEE / cola DIAN simulada (visible en menú técnico) ----------------
app.get('/dian/cola', async () => {
  return dbSafe<any>(async () => {
    const r = await pool.query('select cufe, estado, ambiente, creado_en from dee_documents order by creado_en desc limit 50');
    return { ok: true, cola: r.rows };
  }, { ok: true, cola: [], degradado: true });
});

// ---------------- enlace familiar (modo Camilo, solo lectura) ----------------
// Registra (o renueva) un enlace de solo lectura para la tienda de trabajo.
// Sirve 7 días. Best-effort: si la BD está caída, el cliente igual muestra el
// enlace y reintenta luego.
app.post('/familia', async (req) => {
  const b = (req.body ?? {}) as { token?: string };
  if (!b.token) return { ok: false, error: 'token_requerido' };
  return dbSafe<any>(async () => {
    const s = await pool.query('select id from stores order by creado_en asc limit 1');
    const storeId = s.rows[0]?.id;
    if (!storeId) return { ok: false, error: 'sin_tienda' };
    await pool.query(
      `insert into family_links (store_id, token, expira_en)
       values ($1, $2, now() + interval '7 days')
       on conflict (token) do update set revocado = false, expira_en = now() + interval '7 days'`,
      [storeId, b.token],
    );
    return { ok: true, token: b.token };
  }, { ok: true, token: b.token, degradado: true });
});

app.get('/familia/:token', async (req) => {
  const { token } = req.params as { token: string };
  return dbSafe<any>(async () => {
    const link = await pool.query(
      'select store_id from family_links where token = $1 and revocado = false and expira_en > now()',
      [token],
    );
    if (!link.rowCount) return { ok: false, error: 'enlace_invalido' };
    const storeId = link.rows[0].store_id as string;

    const store = await pool.query('select nombre, dueno from stores where id = $1', [storeId]);
    const hoy = "(creada_en at time zone 'America/Bogota')::date = (now() at time zone 'America/Bogota')::date";
    const ventas = await pool.query(
      `select coalesce(sum(total), 0)::int as total, count(*)::int as num
         from sales where store_id = $1 and not anulada and ${hoy}`,
      [storeId],
    );
    const pagos = await pool.query(
      `select p.metodo, coalesce(sum(p.monto), 0)::int as monto
         from payments p join sales s on s.id = p.sale_id
        where p.store_id = $1 and not s.anulada
          and (s.creada_en at time zone 'America/Bogota')::date = (now() at time zone 'America/Bogota')::date
        group by p.metodo`,
      [storeId],
    );
    const porMetodo: Record<string, number> = {};
    for (const row of pagos.rows) porMetodo[row.metodo] = row.monto;
    const cartera = await pool.query(
      'select coalesce(sum(saldo), 0)::int as total from credit_customers where store_id = $1 and saldo > 0',
      [storeId],
    );
    const productos = await pool.query(
      'select nombre, precio from store_products where store_id = $1 and activo order by ventas_4sem desc, nombre asc limit 12',
      [storeId],
    );
    return {
      ok: true,
      valido: true,
      tienda: store.rows[0] ?? null,
      resumen: {
        total: ventas.rows[0].total,
        numVentas: ventas.rows[0].num,
        porMetodo,
      },
      carteraTotal: cartera.rows[0].total,
      productos: productos.rows,
    };
    // Modo degradado (BD caída): contrato explícito ok:false + degradado:true.
    // El cliente distingue esto de un token inválido y cae a sus datos locales.
  }, { ok: false, degradado: true });
});

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? '0.0.0.0';
app.listen({ port, host }).then(() => {
  console.log(`\n🟢 API TiendAPP escuchando en http://${host}:${port}`);
  console.log('   Endpoints: /salud /catalogo /sync /pago/* /pagar /dian/cola /familia/:token');
  console.log('   GCP: /ocr/cuaderno /ocr/comprobante /voz/transcribir /voz/leer');
  console.log(gcpConfigurado() ? '   ✅ Credenciales GCP detectadas' : '   ⚠️  Sin credenciales GCP (endpoints en fallback)');
});
