import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { Vacio, Cargando } from '../../ui/comunes';
import { ImagenProducto } from '../../ui/ImagenProducto';
import { listarProductos, porAgotarse } from '../../db/repos';
import { iconoCategoria, ordenarCategorias } from '../../lib/categorias';
import { pesos } from '../../lib/format';
import type { ProductoTienda } from '../../types';

type Filtro = 'todo' | 'agotarse' | 'categoria';

export default function MiMercancia() {
  const nav = useNavigate();
  const [productos, setProductos] = useState<ProductoTienda[] | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todo');
  const [categoria, setCategoria] = useState<string>('');

  useEffect(() => {
    listarProductos().then(setProductos);
  }, []);

  const categorias = useMemo(() => {
    if (!productos) return [];
    return ordenarCategorias(Array.from(new Set(productos.map((p) => p.categoria))));
  }, [productos]);

  const porAgotarseCount = useMemo(
    () => (productos ? productos.filter((p) => porAgotarse(p)).length : 0),
    [productos],
  );

  const lista = useMemo(() => {
    if (!productos) return [];
    const q = busqueda.trim().toLowerCase();
    let r = productos.filter((p) => {
      if (!q) return true;
      return (
        p.nombre.toLowerCase().includes(q) || p.categoria.toLowerCase().includes(q)
      );
    });
    if (filtro === 'agotarse') r = r.filter((p) => porAgotarse(p));
    if (filtro === 'categoria' && categoria) r = r.filter((p) => p.categoria === categoria);
    // Por agotarse primero, luego por nombre.
    return r.slice().sort((a, b) => {
      const aa = porAgotarse(a) ? 0 : 1;
      const bb = porAgotarse(b) ? 0 : 1;
      if (aa !== bb) return aa - bb;
      return a.nombre.localeCompare(b.nombre, 'es');
    });
  }, [productos, busqueda, filtro, categoria]);

  if (!productos) {
    return (
      <Layout titulo="Mi mercancía">
        <Cargando texto="Cargando su mercancía…" />
      </Layout>
    );
  }

  return (
    <Layout titulo="Mi mercancía">
      <button
        onClick={() => nav('/agregar')}
        className="btn-terracota mb-3 w-full text-xl"
      >
        ➕ Agregar producto
      </button>

      <div className="mb-3">
        <input
          className="input-grande"
          placeholder="Buscar producto…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          inputMode="search"
        />
      </div>

      <div className="mb-3 flex gap-2 overflow-x-auto scrollbar-oculto pb-1">
        <button
          onClick={() => setFiltro('todo')}
          className={`chip min-h-toque px-4 ${filtro === 'todo' ? 'bg-marca-600 text-white' : 'bg-white border-2 border-gray-200 text-tinta'}`}
        >
          Todo
        </button>
        <button
          onClick={() => setFiltro('agotarse')}
          className={`chip min-h-toque px-4 ${filtro === 'agotarse' ? 'bg-rojo text-white' : 'bg-white border-2 border-gray-200 text-tinta'}`}
        >
          Por agotarse {porAgotarseCount > 0 && `(${porAgotarseCount})`}
        </button>
        <button
          onClick={() => setFiltro('categoria')}
          className={`chip min-h-toque px-4 ${filtro === 'categoria' ? 'bg-marca-600 text-white' : 'bg-white border-2 border-gray-200 text-tinta'}`}
        >
          Por categoría
        </button>
      </div>

      {filtro === 'categoria' && (
        <div className="mb-3 flex flex-wrap gap-2">
          {categorias.map((c) => (
            <button
              key={c}
              onClick={() => setCategoria(c)}
              className={`chip min-h-toque flex items-center gap-2 px-4 ${categoria === c ? 'bg-marca-500 text-white' : 'bg-white border-2 border-gray-200 text-tinta'}`}
            >
              <span aria-hidden>{iconoCategoria(c)}</span>
              {c}
            </button>
          ))}
        </div>
      )}

      {porAgotarseCount > 0 && filtro !== 'agotarse' && (
        <button
          onClick={() => setFiltro('agotarse')}
          className="btn-rojo mb-3 w-full text-lg"
        >
          ⚠️ {porAgotarseCount} producto{porAgotarseCount === 1 ? '' : 's'} por agotarse — Ver
        </button>
      )}

      {lista.length === 0 ? (
        <Vacio icono="📦" texto="No hay productos que mostrar. Pruebe con otra búsqueda." />
      ) : (
        <ul className="flex flex-col gap-2">
          {lista.map((p) => {
            const bajo = porAgotarse(p);
            return (
              <li key={p.id}>
                <button
                  onClick={() => nav(`/producto/${p.id}`)}
                  className={`tarjeta flex w-full items-center gap-3 p-3 text-left active:scale-[0.99] ${bajo ? 'border-2 border-rojo' : ''}`}
                >
                  <ImagenProducto
                    nombre={p.nombre}
                    categoria={p.categoria}
                    ean={p.ean}
                    foto={p.foto}
                    imagen={p.imagen}
                    size={56}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-lg font-bold">{p.nombre}</div>
                    <div className="flex items-center gap-2">
                      <span className={`text-base ${bajo ? 'font-bold text-rojo' : 'text-gray-500'}`}>
                        {p.stock <= 0 ? 'Agotado' : `${p.stock} en existencia`}
                      </span>
                      {bajo && (
                        <span className="chip bg-rojo text-white">Por agotarse</span>
                      )}
                    </div>
                  </div>
                  <div className="text-xl font-bold text-verde">{pesos(p.precio)}</div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Layout>
  );
}
