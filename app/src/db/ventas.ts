import { db } from './schema';
import { uid } from '../lib/id';
import { claveDia } from '../lib/format';
import { encolar } from './sync';
import { generarDee, anularDee } from './dian';
import type { ItemCanasta, PagoVenta, Venta, HechaPor, MovimientoFiado } from '../types';

// Registra una venta, descuenta stock transaccionalmente y genera DEE si aplica.
export async function registrarVenta(opts: {
  items: ItemCanasta[];
  pagos: PagoVenta[];
  descuento?: number;
  hechaPor?: HechaPor;
  clienteFiadoId?: string | null;
  esPrueba?: boolean;
}): Promise<Venta> {
  const total = opts.items.reduce((s, i) => s + i.precioUnit * i.cantidad, 0) - (opts.descuento ?? 0);
  const venta: Venta = {
    id: uid(),
    total,
    descuento: opts.descuento ?? 0,
    items: opts.items,
    pagos: opts.pagos,
    anulada: false,
    hechaPor: opts.hechaPor ?? 'dueno',
    clienteFiadoId: opts.clienteFiadoId ?? null,
    esPrueba: opts.esPrueba ?? false,
    diaClave: claveDia(),
    creadaEn: Date.now(),
  };

  if (venta.esPrueba) {
    // El tutorial no toca registros reales.
    return venta;
  }

  await db.transaction('rw', db.ventas, db.productos, db.movInventario, async () => {
    await db.ventas.add(venta);
    for (const it of opts.items) {
      if (!it.productoTiendaId || it.esGenerico) continue;
      const p = await db.productos.get(it.productoTiendaId);
      if (!p) continue;
      await db.productos.update(p.id, {
        stock: p.stock - it.cantidad,
        ventas4sem: p.ventas4sem + it.cantidad,
        actualizadoEn: Date.now(),
      });
      await db.movInventario.add({
        id: uid(),
        productoTiendaId: p.id,
        tipo: 'venta',
        cantidad: -it.cantidad,
        creadoEn: Date.now(),
      });
    }
  });

  await encolar('venta', venta);
  // DEE solo si la tienda está obligada a facturar.
  generarDee(venta).catch(() => {});
  return venta;
}

// Anula/deshace una venta: restituye stock y registra la anulación (RF-VEN-09/11).
export async function anularVenta(ventaId: string, motivo = 'Deshacer'): Promise<void> {
  const venta = await db.ventas.get(ventaId);
  if (!venta || venta.anulada) return;
  // El movimiento inverso de fiado se crea DENTRO de la misma transacción para
  // que el saldo del cliente y su historial queden trazables y consistentes (F-04).
  let movFiadoReverso: MovimientoFiado | null = null;
  await db.transaction('rw', [db.ventas, db.productos, db.movInventario, db.clientes, db.movFiado], async () => {
    await db.ventas.update(ventaId, { anulada: true, motivoAnulacion: motivo });
    for (const it of venta.items) {
      if (!it.productoTiendaId || it.esGenerico) continue;
      const p = await db.productos.get(it.productoTiendaId);
      if (!p) continue;
      await db.productos.update(p.id, {
        stock: p.stock + it.cantidad,
        ventas4sem: Math.max(0, p.ventas4sem - it.cantidad),
        actualizadoEn: Date.now(),
      });
      await db.movInventario.add({
        id: uid(),
        productoTiendaId: p.id,
        tipo: 'anulacion',
        cantidad: it.cantidad,
        creadoEn: Date.now(),
      });
    }
    // Si fue fiada, revertir el saldo del cliente con un movimiento real.
    if (venta.clienteFiadoId) {
      const fiadoMonto = venta.pagos.filter((p) => p.metodo === 'fiado').reduce((s, p) => s + p.monto, 0);
      if (fiadoMonto > 0) {
        const cli = await db.clientes.get(venta.clienteFiadoId);
        if (cli) {
          const nuevoSaldo = Math.max(0, cli.saldo - fiadoMonto);
          await db.clientes.update(cli.id, {
            saldo: nuevoSaldo,
            ultimaActividad: Date.now(),
            deudaDesde: nuevoSaldo <= 0 ? null : (cli.deudaDesde ?? null),
          });
          movFiadoReverso = {
            id: uid(),
            clienteId: cli.id,
            tipo: 'ajuste',
            monto: -fiadoMonto,
            motivo: 'Anulación de venta fiada',
            ventaId,
            creadoEn: Date.now(),
          };
          await db.movFiado.add(movFiadoReverso);
        }
      }
    }
  });
  await encolar('anulacion', { ventaId, motivo });
  if (movFiadoReverso) await encolar('fiado_mov', movFiadoReverso);
  anularDee(ventaId).catch(() => {});
}

export async function ventasDelDia(dia = claveDia()): Promise<Venta[]> {
  const v = await db.ventas.where('diaClave').equals(dia).toArray();
  return v.filter((x) => !x.esPrueba).sort((a, b) => b.creadaEn - a.creadaEn);
}

export async function ultimaVentaReal(): Promise<Venta | undefined> {
  const v = await db.ventas.orderBy('creadaEn').reverse().filter((x) => !x.esPrueba && !x.anulada).first();
  return v;
}
