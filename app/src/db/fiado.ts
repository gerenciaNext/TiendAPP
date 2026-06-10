import { db } from './schema';
import { uid } from '../lib/id';
import { encolar } from './sync';
import { diasDesde } from '../lib/format';
import type { ClienteFiado, MovimientoFiado, MetodoPago } from '../types';

export async function listarClientes(): Promise<ClienteFiado[]> {
  return db.clientes.toArray();
}

export async function clientesPorFrecuencia(): Promise<ClienteFiado[]> {
  const cs = await db.clientes.toArray();
  return cs.sort((a, b) => b.ultimaActividad - a.ultimaActividad);
}

export async function clientesConSaldo(): Promise<ClienteFiado[]> {
  const cs = await db.clientes.toArray();
  return cs.filter((c) => c.saldo > 0).sort((a, b) => b.saldo - a.saldo);
}

export async function getCliente(id: string): Promise<ClienteFiado | undefined> {
  return db.clientes.get(id);
}

export async function crearCliente(nombre: string, foto?: string | null, telefono?: string | null): Promise<ClienteFiado> {
  const c: ClienteFiado = {
    id: uid(),
    nombre,
    foto: foto ?? null,
    telefono: telefono ?? null,
    saldo: 0,
    ultimaActividad: Date.now(),
    deudaDesde: null,
    creadoEn: Date.now(),
  };
  await db.clientes.put(c);
  await encolar('cliente', c);
  return c;
}

// La antigüedad de la deuda arranca con el primer fiado que deja saldo>0
// y solo se reinicia cuando el saldo vuelve a 0 (RF-FIA-07). Los abonos
// posteriores NO rejuvenecen la cartera.
function nuevaDeudaDesde(saldoAnterior: number, deudaDesde: number | null | undefined): number {
  return saldoAnterior > 0 && deudaDesde != null ? deudaDesde : Date.now();
}

// "Le fié": aumenta la deuda del cliente.
export async function fiar(clienteId: string, monto: number, ventaId?: string): Promise<MovimientoFiado | undefined> {
  const c = await db.clientes.get(clienteId);
  if (!c) return;
  await db.clientes.update(clienteId, {
    saldo: c.saldo + monto,
    ultimaActividad: Date.now(),
    deudaDesde: nuevaDeudaDesde(c.saldo, c.deudaDesde),
  });
  const mov: MovimientoFiado = {
    id: uid(),
    clienteId,
    tipo: 'fiado',
    monto,
    ventaId: ventaId ?? null,
    creadoEn: Date.now(),
  };
  await db.movFiado.add(mov);
  await encolar('fiado_mov', mov);
  return mov;
}

// "Le abonó": reduce la deuda.
export async function abonar(clienteId: string, monto: number, metodo: MetodoPago = 'efectivo'): Promise<MovimientoFiado | undefined> {
  const c = await db.clientes.get(clienteId);
  if (!c) return;
  const nuevoSaldo = Math.max(0, c.saldo - monto);
  await db.clientes.update(clienteId, {
    saldo: nuevoSaldo,
    ultimaActividad: Date.now(),
    deudaDesde: nuevoSaldo <= 0 ? null : (c.deudaDesde ?? null),
  });
  const mov: MovimientoFiado = {
    id: uid(),
    clienteId,
    tipo: 'abono',
    monto: -monto,
    metodo,
    creadoEn: Date.now(),
  };
  await db.movFiado.add(mov);
  await encolar('fiado_mov', mov);
  return mov;
}

// Ajuste "déjelo en cerrado": fija el saldo con motivo.
export async function ajustarSaldo(clienteId: string, nuevoSaldo: number, motivo: string): Promise<MovimientoFiado | undefined> {
  const c = await db.clientes.get(clienteId);
  if (!c) return;
  const diff = nuevoSaldo - c.saldo;
  await db.clientes.update(clienteId, {
    saldo: nuevoSaldo,
    ultimaActividad: Date.now(),
    deudaDesde: nuevoSaldo <= 0 ? null : nuevaDeudaDesde(c.saldo, c.deudaDesde),
  });
  const mov: MovimientoFiado = {
    id: uid(),
    clienteId,
    tipo: 'ajuste',
    monto: diff,
    motivo,
    creadoEn: Date.now(),
  };
  await db.movFiado.add(mov);
  await encolar('fiado_mov', mov);
  return mov;
}

// Deshacer inmediato (franja "Deshacer"): borra el movimiento recién creado
// y restaura el estado anterior del cliente, en vez de crear un movimiento
// inverso fantasma (F-03/F-04).
export interface SnapshotCliente {
  saldo: number;
  ultimaActividad: number;
  deudaDesde: number | null;
}
export async function deshacerMovimiento(
  movId: string,
  clienteId: string,
  snap: SnapshotCliente,
): Promise<void> {
  await db.movFiado.delete(movId);
  await db.clientes.update(clienteId, {
    saldo: snap.saldo,
    ultimaActividad: snap.ultimaActividad,
    deudaDesde: snap.deudaDesde,
  });
  await encolar('fiado_mov_borrar', { movId, clienteId });
}

export async function movimientosCliente(clienteId: string): Promise<MovimientoFiado[]> {
  const m = await db.movFiado.where('clienteId').equals(clienteId).toArray();
  return m.sort((a, b) => b.creadoEn - a.creadoEn);
}

export async function setTelefonoCliente(clienteId: string, telefono: string): Promise<void> {
  await db.clientes.update(clienteId, { telefono });
}

// Cartera total + antigüedad en 4 segmentos (RF-FIA-07).
export interface Cartera {
  total: number;
  segmentos: { menor30: number; d30a60: number; d60a90: number; mayor90: number };
}
export async function resumenCartera(): Promise<Cartera> {
  const clientes = await db.clientes.filter((c) => c.saldo > 0).toArray();
  const seg = { menor30: 0, d30a60: 0, d60a90: 0, mayor90: 0 };
  let total = 0;
  for (const c of clientes) {
    total += c.saldo;
    // Antigüedad por la deuda más vieja, no por el último movimiento: abonar
    // o fiar de nuevo NO debe rejuvenecer la cartera (F-01). Fallback a
    // ultimaActividad para clientes creados antes de esta versión.
    const d = diasDesde(c.deudaDesde ?? c.ultimaActividad);
    if (d < 30) seg.menor30 += c.saldo;
    else if (d < 60) seg.d30a60 += c.saldo;
    else if (d < 90) seg.d60a90 += c.saldo;
    else seg.mayor90 += c.saldo;
  }
  return { total, segmentos: seg };
}
