// Verificación end-to-end de la proyección de sync (fiado + inventario) y del
// endpoint familiar, contra el servidor en PORT (default 8788). Limpia TODO al
// final para no contaminar la BD demo.  Uso: npx tsx scripts/test-proyeccion.ts
import { pool } from '../src/db.ts';

const BASE = `http://localhost:${process.env.PORT ?? 8788}`;
const TOKEN = 'TEST-VERIF-' + Date.now();
const uuid = () => crypto.randomUUID();

const ids = {
  cliente: uuid(),
  m1: uuid(), // fiado +50000
  m2: uuid(), // abono -20000
  m3: uuid(), // fiado +10000 (luego se deshace)
  m4: uuid(), // fiado +9999 (borrado llega ANTES → debe ignorarse)
  producto: uuid(),
};
const opIds: string[] = [];

async function sync(tipo: string, payload: any) {
  const opId = uuid();
  opIds.push(opId);
  const r = await fetch(`${BASE}/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ opId, tipo, payload }),
  });
  const j = await r.json();
  return { opId, j };
}

// Reenvía una op YA enviada (mismo opId) para probar idempotencia.
async function reenviar(opId: string, tipo: string, payload: any) {
  const r = await fetch(`${BASE}/sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ opId, tipo, payload }),
  });
  return (await r.json());
}

const out: string[] = [];
function log(s: string) { out.push(s); console.log(s); }
let fallos = 0;
function check(nombre: string, cond: boolean, detalle = '') {
  log(`${cond ? 'PASS' : 'FAIL'} — ${nombre}${detalle ? '  (' + detalle + ')' : ''}`);
  if (!cond) fallos++;
}

try {
  const store = (await pool.query('select id, nombre from stores order by creado_en asc limit 1')).rows[0];
  log(`Tienda de trabajo: ${store.nombre} (${store.id})`);

  // ---- Baseline para prueba de NO duplicación ----
  const cnt = async (sql: string, p: any[] = []) => Number((await pool.query(sql, p)).rows[0].n);
  const salesAntes = await cnt('select count(*)::int n from sales where store_id=$1', [store.id]);
  const opsAntes = await cnt('select count(*)::int n from sync_ops');

  // ---- 1) Cliente + fiado + abono ----
  const op1 = await sync('cliente', { id: ids.cliente, nombre: 'TEST_Verif_Cartera', telefono: null, foto: null, saldo: 0, ultimaActividad: Date.now(), creadoEn: Date.now() });
  const op2 = await sync('fiado_mov', { id: ids.m1, clienteId: ids.cliente, tipo: 'fiado', monto: 50000, creadoEn: Date.now() });
  const op3 = await sync('fiado_mov', { id: ids.m2, clienteId: ids.cliente, tipo: 'abono', monto: -20000, metodo: 'efectivo', creadoEn: Date.now() });

  let saldo = await cnt('select coalesce(saldo,0)::int n from credit_customers where id=$1', [ids.cliente]);
  check('Saldo cartera tras fiar 50k y abonar 20k = 30000', saldo === 30000, 'saldo=' + saldo);
  let entries = await cnt('select count(*)::int n from credit_entries where customer_id=$1', [ids.cliente]);
  check('credit_entries del cliente = 2', entries === 2, 'entries=' + entries);

  // ---- 2) Idempotencia: reenviar las MISMAS ops no debe duplicar ----
  await reenviar(op1.opId, 'cliente', { id: ids.cliente, nombre: 'TEST_Verif_Cartera', saldo: 0, ultimaActividad: Date.now(), creadoEn: Date.now() });
  await reenviar(op2.opId, 'fiado_mov', { id: ids.m1, clienteId: ids.cliente, tipo: 'fiado', monto: 50000, creadoEn: Date.now() });
  await reenviar(op3.opId, 'fiado_mov', { id: ids.m2, clienteId: ids.cliente, tipo: 'abono', monto: -20000, metodo: 'efectivo', creadoEn: Date.now() });
  saldo = await cnt('select coalesce(saldo,0)::int n from credit_customers where id=$1', [ids.cliente]);
  entries = await cnt('select count(*)::int n from credit_entries where customer_id=$1', [ids.cliente]);
  check('Reenvío idempotente: saldo sigue 30000', saldo === 30000, 'saldo=' + saldo);
  check('Reenvío idempotente: entries sigue 2', entries === 2, 'entries=' + entries);

  // ---- 3) Deshacer un movimiento (fiar 10k y luego borrarlo) ----
  await sync('fiado_mov', { id: ids.m3, clienteId: ids.cliente, tipo: 'fiado', monto: 10000, creadoEn: Date.now() });
  saldo = await cnt('select coalesce(saldo,0)::int n from credit_customers where id=$1', [ids.cliente]);
  check('Tras fiar 10k más, saldo = 40000', saldo === 40000, 'saldo=' + saldo);
  await sync('fiado_mov_borrar', { movId: ids.m3, clienteId: ids.cliente });
  saldo = await cnt('select coalesce(saldo,0)::int n from credit_customers where id=$1', [ids.cliente]);
  entries = await cnt('select count(*)::int n from credit_entries where customer_id=$1', [ids.cliente]);
  check('Deshacer revierte el saldo a 30000', saldo === 30000, 'saldo=' + saldo);
  check('Deshacer borra el asiento (entries=2)', entries === 2, 'entries=' + entries);

  // ---- 4) Orden invertido: el BORRADO llega antes que el alta → debe ignorarse ----
  await sync('fiado_mov_borrar', { movId: ids.m4, clienteId: ids.cliente });
  await sync('fiado_mov', { id: ids.m4, clienteId: ids.cliente, tipo: 'fiado', monto: 9999, creadoEn: Date.now() });
  saldo = await cnt('select coalesce(saldo,0)::int n from credit_customers where id=$1', [ids.cliente]);
  entries = await cnt('select count(*)::int n from credit_entries where customer_id=$1', [ids.cliente]);
  check('Tombstone: alta tras borrado se ignora (saldo 30000)', saldo === 30000, 'saldo=' + saldo);
  check('Tombstone: no se crea asiento huérfano (entries=2)', entries === 2, 'entries=' + entries);

  // ---- 5) Producto + recepción de mercancía (aditiva) ----
  await sync('producto', { id: ids.producto, productId: null, nombre: 'TEST_Verif_Producto', categoria: 'Varios', ean: null, precio: 3500, stock: 10, activo: true, fijado: false, ventas4sem: 0 });
  let stock = await cnt('select coalesce(stock,0)::int n from store_products where id=$1', [ids.producto]);
  check('Producto proyectado con stock 10', stock === 10, 'stock=' + stock);
  const opRec = await sync('recepcion', { id: ids.producto, unidades: 5 });
  stock = await cnt('select coalesce(stock,0)::int n from store_products where id=$1', [ids.producto]);
  check('Recepción suma stock → 15', stock === 15, 'stock=' + stock);
  // Reenviar la recepción NO debe volver a sumar (gate por op_id).
  await reenviar(opRec.opId, 'recepcion', { id: ids.producto, unidades: 5 });
  stock = await cnt('select coalesce(stock,0)::int n from store_products where id=$1', [ids.producto]);
  check('Recepción reenviada NO duplica (stock sigue 15)', stock === 15, 'stock=' + stock);

  // ---- 6) Endpoint familiar refleja cartera y productos reales ----
  await fetch(`${BASE}/familia`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: TOKEN }) });
  const fam = await (await fetch(`${BASE}/familia/${TOKEN}`)).json();
  check('GET /familia válido', fam.ok === true && fam.valido === true);
  const incluyeProducto = (fam.productos ?? []).some((p: any) => p.nombre === 'TEST_Verif_Producto');
  check('Familia: carteraTotal incluye los 30000 del cliente', (fam.carteraTotal ?? 0) >= 30000, 'carteraTotal=' + fam.carteraTotal);
  check('Familia: lista de productos incluye el producto de prueba', incluyeProducto);

  // ---- 7) NO duplicación global (Part B5): sync_ops crece exactamente por ops únicas ----
  const salesDespues = await cnt('select count(*)::int n from sales where store_id=$1', [store.id]);
  const opsDespues = await cnt('select count(*)::int n from sync_ops');
  log(`sync_ops: ${opsAntes} → ${opsDespues} (ops únicas enviadas: ${opIds.length}); sales sin cambios: ${salesAntes}→${salesDespues}`);
  check('sync_ops creció solo por ops únicas (reenvíos no insertan)', opsDespues - opsAntes === opIds.length, `delta=${opsDespues - opsAntes}, esperado=${opIds.length}`);
} catch (e: any) {
  log('ERROR en la prueba: ' + (e?.message ?? e));
  fallos++;
} finally {
  // ---- Limpieza total ----
  try {
    await pool.query('delete from family_links where token = $1', [TOKEN]);
    await pool.query('delete from credit_entries where customer_id = $1', [ids.cliente]);
    await pool.query('delete from credit_customers where id = $1', [ids.cliente]);
    await pool.query('delete from store_products where id = $1', [ids.producto]);
    if (opIds.length) await pool.query('delete from sync_ops where op_id = any($1)', [opIds]);
    log('🧹 Limpieza: filas de prueba eliminadas.');
  } catch (e: any) {
    log('⚠️ Limpieza falló: ' + (e?.message ?? e));
  }
  log(`\n==== RESULTADO: ${fallos === 0 ? 'TODO PASA ✅' : fallos + ' FALLO(S) ❌'} ====`);
  await pool.end();
  process.exit(fallos === 0 ? 0 : 1);
}
