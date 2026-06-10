import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { Vacio } from '../../ui/comunes';
import { ImagenProducto } from '../../ui/ImagenProducto';
import { listarProductos, recibirMercancia } from '../../db/repos';
import { listarProveedores } from '../../db/proveedores';
import { useApp } from '../../state/AppContext';
import { pesos } from '../../lib/format';
import type { ProductoTienda, Proveedor } from '../../types';

interface LineaRecepcion {
  producto: ProductoTienda;
  cantidad: number;
}

export default function RecibirMercancia() {
  const nav = useNavigate();
  const { mostrarFranja } = useApp();

  const [productos, setProductos] = useState<ProductoTienda[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [proveedorId, setProveedorId] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [lineas, setLineas] = useState<LineaRecepcion[]>([]);
  const [totalPagado, setTotalPagado] = useState('');

  useEffect(() => {
    listarProductos().then(setProductos);
    listarProveedores().then(setProveedores);
  }, []);

  const resultados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return [];
    return productos
      .filter((p) => p.nombre.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q))
      .slice(0, 12);
  }, [busqueda, productos]);

  const agregar = (p: ProductoTienda) => {
    setLineas((prev) => {
      const i = prev.findIndex((l) => l.producto.id === p.id);
      if (i >= 0) {
        const c = [...prev];
        c[i] = { ...c[i], cantidad: c[i].cantidad + 1 };
        return c;
      }
      return [...prev, { producto: p, cantidad: 1 }];
    });
    setBusqueda('');
  };

  const cambiar = (id: string, delta: number) => {
    setLineas((prev) =>
      prev
        .map((l) => (l.producto.id === id ? { ...l, cantidad: l.cantidad + delta } : l))
        .filter((l) => l.cantidad > 0),
    );
  };

  const confirmar = async () => {
    if (lineas.length === 0) return;
    for (const l of lineas) {
      await recibirMercancia(l.producto.id, l.cantidad);
    }
    const total = lineas.reduce((s, l) => s + l.cantidad, 0);
    setLineas([]);
    setTotalPagado('');
    mostrarFranja(`Recibió ${total} unidades`, () => {
      // Revertir sumando lo contrario.
      lineas.forEach((l) => recibirMercancia(l.producto.id, -l.cantidad));
    });
    nav('/mi-mercancia');
  };

  return (
    <Layout titulo="Recibí mercancía" atras>
      {/* Proveedor (opcional) */}
      <label className="mb-1 block text-base font-semibold text-gray-600">Proveedor (opcional)</label>
      <select
        className="input-grande mb-3"
        value={proveedorId}
        onChange={(e) => setProveedorId(e.target.value)}
      >
        <option value="">— Sin proveedor —</option>
        {proveedores.map((pr) => (
          <option key={pr.id} value={pr.id}>
            {pr.nombre}
            {pr.empresa ? ` · ${pr.empresa}` : ''}
          </option>
        ))}
      </select>

      <button
        onClick={() => nav('/escaneo?modo=recepcion')}
        className="btn-azul mb-3 w-full text-xl"
      >
        📷 Escanear productos
      </button>

      {/* Buscar manual */}
      <label className="mb-1 block text-base font-semibold text-gray-600">O busque el producto</label>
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
                onClick={() => agregar(p)}
                className="tarjeta flex w-full items-center gap-3 p-3 text-left active:scale-[0.99]"
              >
                <ImagenProducto
                  nombre={p.nombre}
                  categoria={p.categoria}
                  ean={p.ean}
                  foto={p.foto}
                  imagen={p.imagen}
                  size={52}
                />
                <span className="min-w-0 flex-1 truncate text-lg font-semibold">{p.nombre}</span>
                <span className="text-2xl font-bold text-verde">＋</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Lista a recibir */}
      <h2 className="mb-2 mt-5 text-xl font-bold">Lo que va a recibir</h2>
      {lineas.length === 0 ? (
        <Vacio icono="📥" texto="Agregue productos escaneando o buscando arriba." />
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
              <span className="min-w-0 flex-1 truncate text-lg font-semibold">{l.producto.nombre}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => cambiar(l.producto.id, -1)}
                  className="btn-gris min-h-toque min-w-toque text-2xl"
                  aria-label="Quitar uno"
                >
                  −
                </button>
                <span className="w-10 text-center text-2xl font-bold tabular-nums">{l.cantidad}</span>
                <button
                  onClick={() => cambiar(l.producto.id, 1)}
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

      {lineas.length > 0 && (
        <>
          <label className="mb-1 mt-4 block text-base font-semibold text-gray-600">
            Total pagado (opcional)
          </label>
          <input
            className="input-grande"
            placeholder="$0"
            inputMode="numeric"
            value={totalPagado}
            onChange={(e) => setTotalPagado(e.target.value.replace(/[^0-9]/g, ''))}
          />
          {totalPagado && (
            <p className="mt-1 text-base text-gray-500">{pesos(Number(totalPagado))}</p>
          )}
          <button onClick={confirmar} className="btn-principal mt-4">
            ✅ Confirmar recepción
          </button>
        </>
      )}
    </Layout>
  );
}
