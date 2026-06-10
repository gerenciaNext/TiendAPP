// Siembra la tienda demo "Donde Rosa" en Postgres (para sync/backup).
// El demo principal corre offline-first en la PWA; esto es respaldo en servidor.
import { pool } from '../src/db.ts';

try {
  const r = await pool.query(
    `insert into stores (nombre, dueno, telefono, municipio, regimen)
     values ('Donde Rosa', 'Rosa Elena Pérez', '3201234567', 'Bucaramanga', 'no_responsable_iva')
     on conflict (telefono) do update set nombre = excluded.nombre
     returning id`,
  );
  const storeId = r.rows[0].id;
  await pool.query(
    `insert into suppliers (store_id, nombre, empresa, telefono, dia_pedido)
     values ($1,'Don José','Coca-Cola FEMSA','3007778899',2),
            ($1,'Doña Marta','Bimbo','3012223344',4),
            ($1,'El de Postobón','Postobón','3024445566',3)
     on conflict do nothing`,
    [storeId],
  );
  console.log('✅ Tienda demo "Donde Rosa" creada en Postgres. store_id =', storeId);
} catch (e: any) {
  console.error('❌ Error sembrando demo:', e?.message ?? e);
  process.exitCode = 1;
} finally {
  await pool.end();
}
