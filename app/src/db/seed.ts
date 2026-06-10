import { db } from './schema';
import { uid } from '../lib/id';
import { claveDia } from '../lib/format';
import { imagenPorEan } from '../lib/imagenes';
import { CATALOGO } from './repos';
import type { Tienda, ProductoTienda, Venta, ClienteFiado, MovimientoFiado, Proveedor, ItemCanasta, PagoVenta, MetodoPago } from '../types';

// SKUs que tendrá activa "Donde Rosa" (30 productos vivos).
const SKUS_DEMO = [
  'COCA-PERS-400', 'COCA-15L', 'POSTOBON-MANZ-400', 'POSTOBON-COLA-400', 'PEPSI-400',
  'AGUA-CRISTAL-600', 'HIT-NAR-500', 'PONYMALTA-330', 'VIVE100-380', 'AGUILA-330',
  'POKER-330', 'BIMBO-TAJADO-GR', 'RAMO-CHOCORRAMO', 'NOEL-SALTIN-3T', 'OREO-IND',
  'COLOMBINA-BONBONBUM', 'JET-CHOCOLATINA', 'MARGARITA-NAT', 'DETODITO-MIX', 'CHITOS-MEDIANO',
  'DIANA-ARROZ-1000', 'ACEITE-PREMIER-1000', 'PANELA-CUADRADA', 'HUEVO', 'SELLOROJO-250',
  'FAB-450', 'FAMILIA-HIG-4', 'COLGATE-TRIPLE-75', 'MARLBORO-CAJ',
  'BARRIO-CIG-UND', 'BARRIO-HUEVO-UND', 'BARRIO-PAN-LOCAL', 'BARRIO-OTRO',
];

function rnd(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export async function tiendaExiste(): Promise<boolean> {
  return (await db.tiendas.count()) > 0;
}

export async function resetTodo(): Promise<void> {
  await Promise.all([
    db.tiendas.clear(), db.productos.clear(), db.ventas.clear(), db.clientes.clear(),
    db.movFiado.clear(), db.movInventario.clear(), db.proveedores.clear(), db.pedidos.clear(),
    db.dee.clear(), db.sync.clear(), db.cierres.clear(), db.ajustes.clear(),
  ]);
}

// Crea tienda vacía (usado tras onboarding manual).
export async function crearTiendaInicial(t: Partial<Tienda> & { nombre: string; dueno: string; telefono: string; municipio: string }): Promise<Tienda> {
  const tienda: Tienda = {
    id: uid(),
    nombre: t.nombre,
    dueno: t.dueno,
    telefono: t.telefono,
    municipio: t.municipio,
    regimen: t.regimen ?? 'no_responsable_iva',
    nit: t.nit ?? null,
    pin: t.pin ?? null,
    gestorNombre: 'María González',
    gestorCiudad: t.municipio || 'Bucaramanga',
    gestorTelefono: '3185551234',
    onboardingCompleto: false,
    creadoEn: Date.now(),
  };
  await db.tiendas.put(tienda);
  return tienda;
}

// ============================================================
// SEMBRADO DEMO COMPLETO: "Donde Rosa"
// ============================================================
export async function sembrarDemo(): Promise<void> {
  await resetTodo();

  const tienda: Tienda = {
    id: uid(),
    nombre: 'Donde Rosa',
    dueno: 'Rosa Elena Pérez',
    telefono: '3201234567',
    municipio: 'Bucaramanga',
    regimen: 'no_responsable_iva',
    nit: null,
    pin: null,
    gestorNombre: 'María González',
    gestorCiudad: 'Bucaramanga',
    gestorTelefono: '3185551234',
    onboardingCompleto: true,
    creadoEn: Date.now() - 90 * 24 * 3600 * 1000,
  };
  await db.tiendas.put(tienda);

  // --- Productos activos ---
  const productos: ProductoTienda[] = [];
  for (const sku of SKUS_DEMO) {
    const cat = CATALOGO.find((c) => c.id === sku);
    if (!cat) continue;
    const precio = cat.precio_sugerido && cat.precio_sugerido > 0 ? cat.precio_sugerido : rnd(500, 3000);
    // Algunos productos quedan por agotarse para que se vean alertas vivas.
    const bajo = ['PONYMALTA-330', 'NOEL-SALTIN-3T', 'FAB-450', 'DIANA-ARROZ-1000', 'OREO-IND'].includes(sku);
    productos.push({
      id: uid(),
      productId: cat.id,
      nombre: cat.nombre,
      categoria: cat.categoria,
      ean: cat.ean,
      precio,
      precioCompra: Math.round(precio * 0.75),
      stock: bajo ? rnd(1, 4) : rnd(12, 60),
      umbralBajo: null,
      imagen: cat.imagen ?? imagenPorEan(cat.ean),
      activo: true,
      fijado: ['COCA-PERS-400', 'BIMBO-TAJADO-GR', 'AGUILA-330', 'RAMO-CHOCORRAMO'].includes(sku),
      ventas4sem: 0,
      packUnidades: cat.pack_unidades,
      actualizadoEn: Date.now(),
    });
  }
  await db.productos.bulkPut(productos);
  const vendibles = productos.filter((p) => p.precio > 0 && p.productId !== 'BARRIO-OTRO');

  // --- Clientes de fiado (8) ---
  const nombresFiado = ['Don Luis', 'Doña Carmen', 'El de la esquina', 'Marta', 'Don Pedro', 'Sebas', 'La vecina Gloria', 'Jorge taxista'];
  const clientes: ClienteFiado[] = [];
  const movsFiado: MovimientoFiado[] = [];
  for (let i = 0; i < nombresFiado.length; i++) {
    const id = uid();
    // Antigüedad variada para llenar las 4 barras de cartera.
    const diasAtras = [3, 8, 15, 35, 45, 62, 75, 110][i];
    const saldo = rnd(8, 90) * 1000;
    const creado = Date.now() - diasAtras * 24 * 3600 * 1000;
    clientes.push({
      id, nombre: nombresFiado[i],
      telefono: i % 2 === 0 ? '320' + rnd(1000000, 9999999) : null,
      // La antigüedad de la cartera se cuenta desde el fiado más viejo sin pagar
      // (RF-FIA-07 / F-01): aquí es el único fiado del cliente, hecho en `creado`.
      // Fijarlo explícito hace que las barras 30/60/90+ queden estables en el demo.
      foto: null, saldo, ultimaActividad: creado, deudaDesde: creado, creadoEn: creado,
    });
    movsFiado.push({ id: uid(), clienteId: id, tipo: 'fiado', monto: saldo, creadoEn: creado });
  }
  await db.clientes.bulkPut(clientes);
  await db.movFiado.bulkPut(movsFiado);

  // --- Proveedores (3) ---
  const proveedores: Proveedor[] = [
    { id: uid(), nombre: 'Don José', empresa: 'Coca-Cola FEMSA', telefono: '3007778899', foto: null, diaPedido: 2, creadoEn: Date.now() },
    { id: uid(), nombre: 'Doña Marta', empresa: 'Bimbo', telefono: '3012223344', foto: null, diaPedido: 4, creadoEn: Date.now() },
    { id: uid(), nombre: 'El de Postobón', empresa: 'Postobón', telefono: '3024445566', foto: null, diaPedido: 3, creadoEn: Date.now() },
  ];
  await db.proveedores.bulkPut(proveedores);

  // --- 2 semanas de historial de ventas ---
  const ventas: Venta[] = [];
  const metodos: MetodoPago[] = ['efectivo', 'efectivo', 'efectivo', 'efectivo', 'qr', 'qr', 'fiado'];
  for (let d = 13; d >= 0; d--) {
    const fechaBase = new Date();
    fechaBase.setDate(fechaBase.getDate() - d);
    const numVentas = rnd(28, 52);
    for (let v = 0; v < numVentas; v++) {
      const hora = rnd(7, 20);
      const min = rnd(0, 59);
      const fecha = new Date(fechaBase);
      fecha.setHours(hora, min, rnd(0, 59), 0);
      const ts = fecha.getTime();
      const nItems = rnd(1, 4);
      const items: ItemCanasta[] = [];
      for (let k = 0; k < nItems; k++) {
        const prod = pick(vendibles);
        const cant = rnd(1, 3);
        items.push({
          productoTiendaId: prod.id,
          productId: prod.productId,
          nombre: prod.nombre,
          cantidad: cant,
          precioUnit: prod.precio,
          precioOriginal: prod.precio,
          esGenerico: false,
        });
        const idx = productos.findIndex((p) => p.id === prod.id);
        if (idx >= 0 && d < 28) productos[idx].ventas4sem += cant;
      }
      const total = items.reduce((s, it) => s + it.precioUnit * it.cantidad, 0);
      const metodo = pick(metodos);
      const pagos: PagoVenta[] = [
        metodo === 'efectivo'
          ? { metodo, monto: total, recibido: total, cambio: 0 }
          : { metodo, monto: total, detalle: metodo === 'qr' ? pick(['Nequi', 'Daviplata']) : undefined },
      ];
      ventas.push({
        id: uid(), total, descuento: 0, items, pagos,
        anulada: false, hechaPor: 'dueno',
        clienteFiadoId: metodo === 'fiado' ? pick(clientes).id : null,
        esPrueba: false, diaClave: claveDia(ts), creadaEn: ts,
      });
    }
  }
  await db.ventas.bulkPut(ventas);
  // Persistir ventas4sem acumulado en productos.
  await db.productos.bulkPut(productos);
}
