import { useEffect, useMemo, useState } from 'react';
import { Layout } from '../../ui/Layout';
import { Avatar, Vacio, Cargando } from '../../ui/comunes';
import { ImagenProducto } from '../../ui/ImagenProducto';
import { listarProductos, porAgotarse } from '../../db/repos';
import {
  listarProveedores,
  registrarPedido,
  mensajePedido,
  waLink,
} from '../../db/proveedores';
import { useApp } from '../../state/AppContext';
import { pesos } from '../../lib/format';
import type { ProductoTienda, Proveedor, ItemPedido } from '../../types';

const OTROS = '__otros__';

interface Linea {
  producto: ProductoTienda;
  cantidad: number;
  proveedorId: string; // OTROS si no se pudo adivinar
}

function sugerirCantidad(p: ProductoTienda): number {
  return Math.max(1, Math.ceil((p.ventas4sem / 4) * 2));
}

// Adivina el proveedor por coincidencia de la empresa con el nombre/categoría.
function adivinarProveedor(p: ProductoTienda, proveedores: Proveedor[]): string {
  const texto = `${p.nombre} ${p.categoria}`.toLowerCase();
  for (const pr of proveedores) {
    const emp = (pr.empresa ?? '').toLowerCase();
    if (!emp) continue;
    const palabras = emp.split(/[\s(),.-]+/).filter((w) => w.length >= 4);
    if (palabras.some((w) => texto.includes(w))) return pr.id;
  }
  return OTROS;
}

export default function HacerPedido() {
  const { tienda } = useApp();
  const [proveedores, setProveedores] = useState<Proveedor[] | null>(null);
  const [productos, setProductos] = useState<ProductoTienda[]>([]);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [fase, setFase] = useState<'editar' | 'armar'>('editar');
  const [enviados, setEnviados] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      const [prods, provs] = await Promise.all([listarProductos(), listarProveedores()]);
      setProductos(prods);
      setProveedores(provs);
      const bajos = prods.filter((p) => porAgotarse(p));
      setLineas(
        bajos.map((p) => ({
          producto: p,
          cantidad: sugerirCantidad(p),
          proveedorId: adivinarProveedor(p, provs),
        })),
      );
    })();
  }, []);

  const resultados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return [];
    const yaIds = new Set(lineas.map((l) => l.producto.id));
    return productos
      .filter((p) => !yaIds.has(p.id))
      .filter((p) => p.nombre.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q))
      .slice(0, 10);
  }, [busqueda, productos, lineas]);

  const grupos = useMemo(() => {
    const m = new Map<string, Linea[]>();
    for (const l of lineas) {
      const k = l.proveedorId;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(l);
    }
    return m;
  }, [lineas]);

  const provDe = (id: string) => (proveedores ?? []).find((p) => p.id === id);

  const cambiarCant = (id: string, delta: number) => {
    setLineas((prev) =>
      prev
        .map((l) => (l.producto.id === id ? { ...l, cantidad: l.cantidad + delta } : l))
        .filter((l) => l.cantidad > 0),
    );
  };

  const cambiarProv = (id: string, proveedorId: string) => {
    setLineas((prev) => prev.map((l) => (l.producto.id === id ? { ...l, proveedorId } : l)));
  };

  const agregarExtra = (p: ProductoTienda) => {
    setLineas((prev) => [
      ...prev,
      { producto: p, cantidad: sugerirCantidad(p), proveedorId: adivinarProveedor(p, proveedores ?? []) },
    ]);
    setBusqueda('');
  };

  const itemsDe = (ls: Linea[]): ItemPedido[] =>
    ls.map((l) => ({
      nombre: l.producto.nombre,
      cantidad: l.cantidad,
      precioEstimado: l.producto.precioCompra ?? l.producto.precio,
    }));

  const enviar = (pr: Proveedor, ls: Linea[]) => {
    const items = itemsDe(ls);
    const msg = mensajePedido(pr, items, tienda?.nombre ?? 'mi tienda', tienda?.municipio ?? '');
    window.open(waLink(pr.telefono, msg), '_blank');
    registrarPedido(pr, items);
    setEnviados((prev) => new Set(prev).add(pr.id));
  };

  if (proveedores === null) {
    return (
      <Layout titulo="Pedir mercancía" atras>
        <Cargando />
      </Layout>
    );
  }

  return (
    <Layout titulo="Pedir mercancía" atras>
      {fase === 'editar' && (
        <>
          <h2 className="mb-3 text-xl font-bold leading-snug">
            Estos son los productos que se le están acabando. ¿Qué quiere pedir?
          </h2>

          {lineas.length === 0 ? (
            <Vacio icono="✅" texto="Por ahora nada se está acabando. Puede agregar productos abajo." />
          ) : (
            <ul className="flex flex-col gap-2">
              {lineas.map((l) => (
                <li key={l.producto.id} className="tarjeta flex items-center gap-3 p-3">
                  <ImagenProducto
                    nombre={l.producto.nombre}
                    categoria={l.producto.categoria}
                    ean={l.producto.ean}
                    foto={l.producto.foto}
                    imagen={l.producto.imagen}
                    size={52}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-lg font-semibold">{l.producto.nombre}</div>
                    <div className="text-sm text-gray-500">Quedan {Math.max(0, l.producto.stock)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => cambiarCant(l.producto.id, -1)}
                      className="btn-gris min-h-toque min-w-toque text-2xl"
                      aria-label="Quitar uno"
                    >
                      −
                    </button>
                    <span className="w-10 text-center text-2xl font-bold tabular-nums">{l.cantidad}</span>
                    <button
                      onClick={() => cambiarCant(l.producto.id, 1)}
                      className="btn-azul min-h-toque min-w-toque text-2xl"
                      aria-label="Agregar uno"
                    >
                      ＋
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <label className="mb-1 mt-5 block text-base font-semibold text-gray-600">
            Agregar otro producto
          </label>
          <input
            className="input-grande"
            placeholder="Buscar producto…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            inputMode="search"
          />
          {resultados.length > 0 && (
            <ul className="mt-2 flex flex-col gap-2">
              {resultados.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => agregarExtra(p)}
                    className="tarjeta flex w-full items-center gap-3 p-3 text-left active:scale-[0.99]"
                  >
                    <ImagenProducto
                      nombre={p.nombre}
                      categoria={p.categoria}
                      ean={p.ean}
                      foto={p.foto}
                      imagen={p.imagen}
                      size={48}
                    />
                    <span className="min-w-0 flex-1 truncate text-lg font-semibold">{p.nombre}</span>
                    <span className="text-2xl font-bold text-verde">＋</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {lineas.length > 0 && (
            <button onClick={() => setFase('armar')} className="btn-principal mt-5">
              📋 Armar pedidos
            </button>
          )}
        </>
      )}

      {fase === 'armar' && (
        <>
          <button onClick={() => setFase('editar')} className="btn-gris mb-3 w-full text-lg">
            ← Volver a editar
          </button>

          {Array.from(grupos.entries()).map(([provId, ls]) => {
            const pr = provDe(provId);
            const total = ls.reduce(
              (s, l) => s + (l.producto.precioCompra ?? l.producto.precio) * l.cantidad,
              0,
            );

            // Grupo "Otros": pedir asignar un proveedor.
            if (!pr) {
              return (
                <div key={provId} className="tarjeta mb-3 border-2 border-amarillo-borde p-4">
                  <h3 className="mb-1 text-xl font-bold">Sin proveedor asignado</h3>
                  <p className="mb-2 text-base text-gray-500">
                    Escoja a quién pedirle estos productos:
                  </p>
                  <ul className="mb-2 flex flex-col gap-2">
                    {ls.map((l) => (
                      <li key={l.producto.id} className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate">
                          {l.cantidad} × {l.producto.nombre}
                        </span>
                        <select
                          className="input-grande max-w-[55%] py-2 text-base"
                          value=""
                          onChange={(e) => e.target.value && cambiarProv(l.producto.id, e.target.value)}
                        >
                          <option value="">Asignar proveedor…</option>
                          {proveedores.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nombre}
                              {p.empresa ? ` · ${p.empresa}` : ''}
                            </option>
                          ))}
                        </select>
                      </li>
                    ))}
                  </ul>
                  {proveedores.length === 0 && (
                    <p className="text-sm text-rojo">
                      Primero agregue proveedores en la pantalla de Proveedores.
                    </p>
                  )}
                </div>
              );
            }

            const items = itemsDe(ls);
            const msg = mensajePedido(
              pr,
              items,
              tienda?.nombre ?? 'mi tienda',
              tienda?.municipio ?? '',
            );
            const yaEnviado = enviados.has(pr.id);

            return (
              <div key={provId} className="tarjeta mb-3 p-4">
                <div className="mb-2 flex items-center gap-3">
                  <Avatar nombre={pr.nombre} foto={pr.foto} size={44} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-lg font-bold">{pr.nombre}</div>
                    {pr.empresa && <div className="truncate text-sm text-gray-500">{pr.empresa}</div>}
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-500">Estimado</div>
                    <div className="text-xl font-bold text-verde">{pesos(total)}</div>
                  </div>
                </div>
                <pre className="mb-3 whitespace-pre-wrap rounded-xl2 bg-humo p-3 text-sm text-tinta">
                  {msg}
                </pre>
                <button
                  onClick={() => enviar(pr, ls)}
                  className={`w-full text-xl ${yaEnviado ? 'btn-gris' : 'btn-verde'}`}
                >
                  {yaEnviado ? '✅ Pedido enviado' : '💬 Enviar pedido por WhatsApp'}
                </button>
              </div>
            );
          })}
        </>
      )}
    </Layout>
  );
}
