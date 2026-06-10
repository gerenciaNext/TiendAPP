import { db } from './schema';
import { uid } from '../lib/id';
import { encolar } from './sync';
import type { Proveedor, PedidoProveedor, ItemPedido } from '../types';

// Grandes proveedores sugeridos (RF-PRO-01).
export const PROVEEDORES_SUGERIDOS = [
  { empresa: 'Coca-Cola FEMSA', nombre: 'Don José' },
  { empresa: 'Postobón', nombre: 'El de Postobón' },
  { empresa: 'Bavaria', nombre: 'Distribuidor Bavaria' },
  { empresa: 'Bimbo', nombre: 'Doña Marta de Bimbo' },
  { empresa: 'Ramo', nombre: 'El de Ramo' },
  { empresa: 'Colombina', nombre: 'Vendedor Colombina' },
  { empresa: 'Nutresa (Noel)', nombre: 'El de Noel' },
  { empresa: 'Alpina', nombre: 'El carro de Alpina' },
  { empresa: 'Colanta', nombre: 'El de Colanta' },
  { empresa: 'Familia', nombre: 'Distribuidor Familia' },
];

export async function listarProveedores(): Promise<Proveedor[]> {
  return db.proveedores.toArray();
}

export async function getProveedor(id: string): Promise<Proveedor | undefined> {
  return db.proveedores.get(id);
}

export async function crearProveedor(data: { nombre: string; empresa?: string; telefono?: string; foto?: string | null }): Promise<Proveedor> {
  const p: Proveedor = {
    id: uid(),
    nombre: data.nombre,
    empresa: data.empresa,
    telefono: data.telefono,
    foto: data.foto ?? null,
    diaPedido: null,
    creadoEn: Date.now(),
  };
  await db.proveedores.put(p);
  await encolar('proveedor', p);
  return p;
}

export async function registrarPedido(proveedor: Proveedor, items: ItemPedido[]): Promise<PedidoProveedor> {
  const total = items.reduce((s, i) => s + i.precioEstimado * i.cantidad, 0);
  const pedido: PedidoProveedor = {
    id: uid(),
    proveedorId: proveedor.id,
    proveedorNombre: proveedor.nombre,
    items,
    totalEstimado: total,
    estado: 'enviado',
    creadoEn: Date.now(),
  };
  await db.pedidos.put(pedido);
  await encolar('pedido', pedido);
  return pedido;
}

export async function pedidosDeProveedor(proveedorId: string): Promise<PedidoProveedor[]> {
  const p = await db.pedidos.where('proveedorId').equals(proveedorId).toArray();
  return p.sort((a, b) => b.creadoEn - a.creadoEn);
}

export async function cambiarEstadoPedido(id: string, estado: PedidoProveedor['estado']): Promise<void> {
  await db.pedidos.update(id, { estado });
  await encolar('pedido_estado', { id, estado });
}

// Arma mensaje WhatsApp formateado (RF-PRO-03).
export function mensajePedido(proveedor: Proveedor, items: ItemPedido[], tienda: string, municipio: string): string {
  const lineas = items.map((i) => `• ${i.cantidad} ${i.presentacion ?? ''} ${i.nombre}`.replace(/\s+/g, ' ').trim());
  const total = items.reduce((s, i) => s + i.precioEstimado * i.cantidad, 0);
  return (
    `${proveedor.nombre}, buenos días. Le solicito el siguiente pedido para ${tienda} (${municipio}):\n\n` +
    lineas.join('\n') +
    `\n\nTotal estimado: $${total.toLocaleString('es-CO')}.\n¡Gracias!`
  );
}

export function waLink(telefono: string | undefined, mensaje: string): string {
  const tel = (telefono ?? '').replace(/[^0-9]/g, '');
  const num = tel.length === 10 ? '57' + tel : tel;
  return `https://wa.me/${num}?text=${encodeURIComponent(mensaje)}`;
}

// Enlace `tel:` normalizado con el indicativo de Colombia (+57). Misma lógica
// que waLink: a un celular de 10 dígitos le antepone 57; si ya trae indicativo
// lo respeta. Reutilizado por proveedores y clientes (A-09).
export function telLink(telefono: string | undefined): string {
  const tel = (telefono ?? '').replace(/[^0-9]/g, '');
  const num = tel.length === 10 ? '57' + tel : tel;
  return `tel:+${num}`;
}
