// ============================================================
// Tipos compartidos de TiendAPP (frozen foundation)
// ============================================================

export type Regimen = 'no_responsable_iva' | 'obligado_facturar';
export type MetodoPago = 'efectivo' | 'qr' | 'tarjeta' | 'fiado';
export type HechaPor = 'dueno' | 'ayudante';
export type Unidad = 'unidad' | 'libra' | 'granel' | 'paca' | 'porcion';

// Producto del catálogo nacional (solo lectura, embebido para offline)
export interface ProductoCatalogo {
  id: string;
  ean: string | null;
  nombre: string;
  marca: string | null;
  presentacion: string | null;
  categoria: string;
  precio_sugerido: number | null;
  unidad: string;
  pack_de: string | null;
  pack_unidades: number | null;
  es_barrio: boolean;
  // Imagen del producto: ruta local cacheada (/productos/<ean>.jpg) o URL.
  // Se resuelve por EAN vía data/imagenes.json (Open Food Facts, ODbL).
  imagen?: string | null;
}

// Tienda / cuenta del tendero
export interface Tienda {
  id: string;
  nombre: string;
  dueno: string;
  telefono: string;
  municipio: string;
  regimen: Regimen;
  nit?: string | null;
  pin?: string | null;
  gestorNombre?: string;
  gestorCiudad?: string;
  gestorTelefono?: string;
  gestorFoto?: string;
  onboardingCompleto: boolean;
  creadoEn: number;
}

// Producto activo de la tienda (inventario)
export interface ProductoTienda {
  id: string; // uuid local
  productId: string | null; // ref a catálogo
  nombre: string;
  categoria: string;
  ean: string | null;
  precio: number;
  precioCompra?: number | null;
  stock: number;
  umbralBajo?: number | null;
  foto?: string | null; // foto tomada por el tendero (dataURL) — prioritaria
  imagen?: string | null; // imagen del catálogo/OFF (ruta o URL) — fallback
  activo: boolean;
  fijado: boolean;
  ventas4sem: number; // unidades vendidas últimas 4 semanas (media móvil)
  packUnidades?: number | null; // si vende paca, cuántas unidades
  actualizadoEn: number;
}

export interface ItemCanasta {
  productoTiendaId: string | null; // null = genérico "Otro"
  productId: string | null;
  nombre: string;
  cantidad: number;
  precioUnit: number;
  precioOriginal: number;
  esGenerico: boolean;
}

export interface PagoVenta {
  metodo: MetodoPago;
  monto: number;
  detalle?: string; // 'Nequi', 'Daviplata', 'Bre-B'
  recibido?: number;
  cambio?: number;
}

export interface Venta {
  id: string;
  total: number;
  descuento: number;
  items: ItemCanasta[];
  pagos: PagoVenta[];
  anulada: boolean;
  motivoAnulacion?: string;
  hechaPor: HechaPor;
  clienteFiadoId?: string | null;
  esPrueba?: boolean; // venta del tutorial de onboarding, no cuenta
  diaClave: string; // YYYY-MM-DD Bogotá
  creadaEn: number;
}

export interface ClienteFiado {
  id: string;
  nombre: string;
  telefono?: string | null;
  foto?: string | null;
  saldo: number;
  ultimaActividad: number; // último movimiento (para ordenar por frecuencia)
  deudaDesde?: number | null; // creadoEn del fiado más viejo con saldo>0 (para antigüedad real, RF-FIA-07)
  creadoEn: number;
}

export type TipoFiado = 'fiado' | 'abono' | 'ajuste';
export interface MovimientoFiado {
  id: string;
  clienteId: string;
  tipo: TipoFiado;
  monto: number; // + aumenta deuda, - la baja
  metodo?: MetodoPago;
  motivo?: string;
  ventaId?: string | null;
  creadoEn: number;
}

export type TipoMovInv = 'venta' | 'anulacion' | 'recepcion' | 'ajuste';
export interface MovimientoInventario {
  id: string;
  productoTiendaId: string;
  tipo: TipoMovInv;
  cantidad: number; // + entra, - sale
  motivo?: string;
  creadoEn: number;
}

export interface Proveedor {
  id: string;
  nombre: string;
  empresa?: string;
  telefono?: string;
  foto?: string | null;
  diaPedido?: number | null; // 0..6
  creadoEn: number;
}

export interface ItemPedido {
  nombre: string;
  cantidad: number;
  presentacion?: string;
  precioEstimado: number;
}
export type EstadoPedido = 'enviado' | 'recibido' | 'pagado';
export interface PedidoProveedor {
  id: string;
  proveedorId: string;
  proveedorNombre: string;
  items: ItemPedido[];
  totalEstimado: number;
  estado: EstadoPedido;
  creadoEn: number;
}

export type EstadoDee = 'pendiente' | 'enviado' | 'anulado';
export interface DocumentoDee {
  id: string;
  ventaId: string;
  cufe: string;
  xml: string;
  estado: EstadoDee;
  ambiente: 'sandbox' | 'produccion';
  intentos: number;
  creadoEn: number;
  enviadoEn?: number | null;
}

// Operación pendiente de sincronizar (outbox)
export type EstadoSync = 'pendiente' | 'enviando' | 'enviado' | 'error';
export interface OpSync {
  id: string; // op_id idempotente
  tipo: string; // 'venta' | 'abono' | 'fiado' | 'ajuste' | 'cierre' ...
  payload: unknown;
  estado: EstadoSync;
  intentos: number;
  proximoIntento: number; // timestamp
  enviandoDesde?: number; // timestamp en que pasó a 'enviando' (para rescatar colgados)
  creadoEn: number;
  error?: string;
}

export interface CierreCaja {
  id: string;
  diaClave: string;
  totalVendido: number;
  porMetodo: Record<string, number>;
  efectivoContado?: number;
  diferencia?: number;
  creadoEn: number;
}

export interface Ajuste {
  // setting key/value (sesión, modo ayudante, etc.)
  clave: string;
  valor: unknown;
}
