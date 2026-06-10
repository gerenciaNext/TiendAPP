import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { BotonVoz } from '../../ui/BotonVoz';
import { CamaraEnVivo } from '../../ui/CamaraEnVivo';
import { TecladoNumerico } from '../../ui/TecladoNumerico';
import { ImagenProducto } from '../../ui/ImagenProducto';
import { buscar, type ResultadoBusqueda } from '../../db/busqueda';
import { crearProducto, activarDelCatalogo, CATALOGO } from '../../db/repos';
import { ordenarCategorias } from '../../lib/categorias';
import { pesos } from '../../lib/format';
import { bipExito, bipError } from '../../lib/sonido';

type Vista = 'inicio' | 'foto' | 'datos' | 'buscar';

// Producto recién agregado, para la pantalla de éxito.
interface Guardado {
  nombre: string;
  foto?: string | null;
  imagen?: string | null;
  categoria?: string | null;
}

export default function AgregarProducto() {
  const nav = useNavigate();
  const location = useLocation();
  const nombrePrevio = (location.state as { nombre?: string } | null)?.nombre?.trim() ?? '';

  // Si llegamos con un nombre sugerido (desde "Vender → no lo encontré"),
  // arrancamos directo en el formulario con el nombre puesto.
  const [vista, setVista] = useState<Vista>(nombrePrevio ? 'datos' : 'inicio');
  const [guardado, setGuardado] = useState<Guardado | null>(null);

  const categorias = useMemo(
    () => ordenarCategorias(Array.from(new Set(CATALOGO.map((c) => c.categoria)))),
    [],
  );

  const reiniciar = () => {
    setGuardado(null);
    setVista('inicio');
  };

  // ---------- Pantalla de éxito ----------
  if (guardado) {
    return (
      <Layout titulo="Agregar producto" atras nav={false}>
        <div className="flex flex-col items-center gap-5 px-2 py-6 text-center">
          <div className="aparece-pop flex flex-col items-center gap-3">
            <ImagenProducto
              nombre={guardado.nombre}
              categoria={guardado.categoria}
              foto={guardado.foto}
              imagen={guardado.imagen}
              size={120}
            />
            <div className="text-5xl">✅</div>
            <h2 className="text-2xl font-extrabold text-verde">¡Quedó guardado!</h2>
            <p className="text-lg font-semibold text-tinta">{guardado.nombre}</p>
          </div>
          <div className="flex w-full flex-col gap-2">
            <button onClick={reiniciar} className="btn-principal text-lg">
              ➕ Agregar otro
            </button>
            <button onClick={() => nav('/mi-mercancia')} className="btn-azul text-lg">
              📦 Ver mi mercancía
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  // ---------- Menú inicial: maneras fáciles de agregar ----------
  if (vista === 'inicio') {
    return (
      <Layout titulo="Agregar producto" atras nav={false}>
        <div className="flex flex-col gap-3 pb-4">
          <p className="px-1 text-lg text-gray-600">¿Cómo quiere agregar el producto?</p>

          <TarjetaMetodo
            icono="📷"
            titulo="Escanear código de barras"
            detalle="Apunte la cámara al código y listo."
            onTocar={() => nav('/escaneo')}
          />
          <TarjetaMetodo
            icono="📸"
            titulo="Tomar foto del producto"
            detalle="Tómele una foto y póngale el precio."
            onTocar={() => setVista('foto')}
          />
          <TarjetaMetodo
            icono="🎙️"
            titulo="Dictar el nombre"
            detalle="Diga el nombre y póngale el precio."
            onTocar={() => setVista('datos')}
          />
          <TarjetaMetodo
            icono="🔎"
            titulo="Buscar en el catálogo"
            detalle="Busque productos conocidos y actívelos."
            onTocar={() => setVista('buscar')}
          />
        </div>
      </Layout>
    );
  }

  // ---------- Tomar foto ----------
  if (vista === 'foto') {
    return (
      <Layout titulo="Tomar foto" atras nav={false}>
        <div className="flex flex-col gap-4 pb-4">
          <FlujoFoto
            categorias={categorias}
            nombreInicial={nombrePrevio}
            onVolver={() => setVista('inicio')}
            onGuardado={setGuardado}
          />
        </div>
      </Layout>
    );
  }

  // ---------- Dictar / escribir nombre + precio ----------
  if (vista === 'datos') {
    return (
      <Layout titulo="Nuevo producto" atras nav={false}>
        <div className="flex flex-col gap-4 pb-4">
          <CamposProducto
            categorias={categorias}
            nombreInicial={nombrePrevio}
            onVolver={() => setVista('inicio')}
            onGuardado={setGuardado}
          />
        </div>
      </Layout>
    );
  }

  // ---------- Buscar en el catálogo ----------
  return (
    <Layout titulo="Buscar en el catálogo" atras nav={false}>
      <div className="flex flex-col gap-3 pb-4">
        <BuscadorCatalogo onVolver={() => setVista('inicio')} onGuardado={setGuardado} />
      </div>
    </Layout>
  );
}

// ============================================================
// Tarjeta grande de método (Rappi-style)
// ============================================================
function TarjetaMetodo({
  icono,
  titulo,
  detalle,
  onTocar,
}: {
  icono: string;
  titulo: string;
  detalle: string;
  onTocar: () => void;
}) {
  return (
    <button
      onClick={onTocar}
      className="tarjeta sube-suave flex min-h-[88px] w-full items-center gap-4 p-4 text-left active:scale-[0.98]"
    >
      <span className="text-4xl">{icono}</span>
      <span className="flex-1">
        <span className="block text-xl font-bold text-tinta">{titulo}</span>
        <span className="block text-base text-gray-500">{detalle}</span>
      </span>
      <span className="text-2xl text-gray-300">›</span>
    </button>
  );
}

// ============================================================
// Flujo "Tomar foto": cámara en vivo + campos del producto
// ============================================================
function FlujoFoto({
  categorias,
  nombreInicial,
  onVolver,
  onGuardado,
}: {
  categorias: string[];
  nombreInicial: string;
  onVolver: () => void;
  onGuardado: (g: Guardado) => void;
}) {
  const [foto, setFoto] = useState<string | null>(null);

  return (
    <>
      <CamaraEnVivo etiqueta="Tomar foto del producto" onFoto={setFoto} />
      {foto ? (
        <CamposProducto
          categorias={categorias}
          nombreInicial={nombreInicial}
          foto={foto}
          onVolver={onVolver}
          onGuardado={onGuardado}
        />
      ) : (
        <p className="text-center text-base text-gray-500">
          Tome la foto y enseguida le pongo el nombre y el precio.
        </p>
      )}
    </>
  );
}

// ============================================================
// Campos del producto: nombre (con voz) + precio + categoría
// ============================================================
function CamposProducto({
  categorias,
  nombreInicial,
  foto,
  onVolver,
  onGuardado,
}: {
  categorias: string[];
  nombreInicial: string;
  foto?: string | null;
  onVolver: () => void;
  onGuardado: (g: Guardado) => void;
}) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [precio, setPrecio] = useState(0);
  const [categoria, setCategoria] = useState<string>('');
  const [error, setError] = useState('');
  const [avisoPrecio, setAvisoPrecio] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    const n = nombre.trim();
    if (!n) {
      bipError();
      setError('Escríbame o dícteme el nombre del producto.');
      return;
    }
    // Aviso (no bloquea): si el precio quedó en cero, pide confirmar una vez.
    if (precio <= 0 && !avisoPrecio) {
      bipError();
      setAvisoPrecio(true);
      return;
    }
    setGuardando(true);
    try {
      const cat = categoria || 'Varios';
      await crearProducto({
        nombre: n,
        precio,
        foto: foto ?? null,
        categoria: cat,
      });
      bipExito();
      onGuardado({ nombre: n, foto: foto ?? null, categoria: cat });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label className="mb-1 block text-lg font-semibold text-tinta">Nombre</label>
        <div className="flex items-end gap-2">
          <input
            className="input-grande flex-1"
            placeholder="Ej.: Arroz Diana libra"
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value);
              setError('');
            }}
            autoComplete="off"
          />
          <BotonVoz onTexto={(t) => { setNombre(t); setError(''); }} etiqueta="Dictar el nombre" />
        </div>
        {error && <p className="mt-1 text-base font-semibold text-rojo">{error}</p>}
      </div>

      <div>
        <label className="mb-1 block text-lg font-semibold text-tinta">Precio</label>
        <TecladoNumerico
          valorInicial={0}
          comoPesos
          onCambio={(v) => {
            setPrecio(v);
            setAvisoPrecio(false);
          }}
        />
      </div>

      <div>
        <label className="mb-1 block text-lg font-semibold text-tinta">Categoría (opcional)</label>
        <div className="flex flex-wrap gap-2">
          {categorias.map((c) => (
            <button
              key={c}
              onClick={() => setCategoria((prev) => (prev === c ? '' : c))}
              className={`chip ${categoria === c ? 'bg-marca-600 text-white' : ''}`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {avisoPrecio && (
        <div className="rounded-xl2 border-2 border-amarillo-borde bg-amarillo-franja px-4 py-3 text-base font-semibold text-tinta">
          Le quedó sin precio. Toque otra vez «Guardar» para guardarlo así.
        </div>
      )}

      <div className="flex gap-2">
        <button onClick={onVolver} className="btn-gris flex-1 text-lg" disabled={guardando}>
          ← Volver
        </button>
        <button onClick={guardar} className="btn-principal flex-[2] text-lg disabled:opacity-50" disabled={guardando}>
          ✓ Guardar {precio > 0 ? pesos(precio) : ''}
        </button>
      </div>
    </div>
  );
}

// ============================================================
// Buscar en el catálogo: filas grandes con imagen
// ============================================================
function BuscadorCatalogo({
  onVolver,
  onGuardado,
}: {
  onVolver: () => void;
  onGuardado: (g: Guardado) => void;
}) {
  const [consulta, setConsulta] = useState('');
  const [resultados, setResultados] = useState<ResultadoBusqueda[]>([]);
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    const q = consulta.trim();
    if (q.length < 2) {
      setResultados([]);
      return;
    }
    let activo = true;
    const t = setTimeout(async () => {
      const r = await buscar(q);
      if (activo) setResultados(r);
    }, 180);
    return () => {
      activo = false;
      clearTimeout(t);
    };
  }, [consulta]);

  const tocar = async (r: ResultadoBusqueda) => {
    if (r.tipo === 'catalogo' && r.catalogo) {
      const p = await activarDelCatalogo(r.catalogo, r.catalogo.precio_sugerido ?? 0);
      bipExito();
      onGuardado({ nombre: p.nombre, imagen: p.imagen, categoria: p.categoria, foto: p.foto });
    } else {
      // Ya existe en la tienda: no hay nada que crear.
      setAviso(`«${r.nombre}» ya está en su mercancía.`);
      setTimeout(() => setAviso(''), 3500);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <input
          className="input-grande flex-1"
          placeholder="Escriba el nombre…"
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          inputMode="search"
          autoComplete="off"
          autoFocus
        />
        <BotonVoz onTexto={(t) => setConsulta(t)} etiqueta="Buscar por voz" />
      </div>

      {aviso && (
        <div className="rounded-xl2 border-2 border-marca-200 bg-marca-50 px-4 py-2 text-base font-semibold text-marca-700">
          {aviso}
        </div>
      )}

      {resultados.length > 0 && (
        <div className="tarjeta divide-y divide-gray-100 overflow-hidden">
          {resultados.map((r, i) => (
            <button
              key={`${r.tipo}-${r.productoTienda?.id ?? r.catalogo?.id ?? i}`}
              onClick={() => tocar(r)}
              className="flex w-full min-h-toque items-center gap-3 px-3 py-3 text-left active:bg-marca-50"
            >
              <ImagenProducto
                nombre={r.nombre}
                categoria={r.categoria}
                ean={r.ean}
                imagen={r.imagen}
                size={44}
              />
              <span className="flex-1">
                <span className="block text-lg font-semibold">{r.nombre}</span>
                <span className="text-sm text-gray-500">
                  {r.tipo === 'catalogo' ? 'Tocar para agregar' : 'Ya está en su mercancía'}
                </span>
              </span>
              <span className="text-lg font-bold text-marca-600">{r.precio != null ? pesos(r.precio) : '—'}</span>
            </button>
          ))}
        </div>
      )}

      {consulta.trim().length >= 2 && resultados.length === 0 && (
        <p className="px-1 py-4 text-center text-lg text-gray-500">
          No encontré nada. Pruebe «Tomar foto» o «Dictar el nombre».
        </p>
      )}

      <button onClick={onVolver} className="btn-gris mt-2 text-lg">
        ← Volver
      </button>
    </>
  );
}
