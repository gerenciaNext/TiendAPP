import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { HojaInferior, Cargando, Vacio } from '../../ui/comunes';
import { ImagenProducto } from '../../ui/ImagenProducto';
import { TecladoNumerico } from '../../ui/TecladoNumerico';
import {
  getProducto,
  actualizarPrecio,
  recibirMercancia,
  ajustarStock,
  porAgotarse,
} from '../../db/repos';
import { useApp } from '../../state/AppContext';
import { useCarrito } from '../../state/CarritoContext';
import { pesos } from '../../lib/format';
import type { ProductoTienda } from '../../types';

const MOTIVOS = ['Vencido', 'Se dañó', 'Me lo robaron', 'Otro'];

export default function DetalleProducto() {
  const { id } = useParams();
  const nav = useNavigate();
  const { mostrarFranja } = useApp();
  const { agregarProducto } = useCarrito();

  const [producto, setProducto] = useState<ProductoTienda | null | undefined>(undefined);
  const [precioTxt, setPrecioTxt] = useState('');

  const [hojaRecibir, setHojaRecibir] = useState(false);
  const [hojaAjustar, setHojaAjustar] = useState(false);
  const [cantRecibir, setCantRecibir] = useState(0);
  const [conteoReal, setConteoReal] = useState(0);

  const cargar = async () => {
    if (!id) return;
    const p = await getProducto(id);
    setProducto(p ?? null);
    if (p) {
      setPrecioTxt(String(p.precio));
      setConteoReal(p.stock);
    }
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (producto === undefined) {
    return (
      <Layout titulo="Producto" atras>
        <Cargando />
      </Layout>
    );
  }
  if (producto === null || !id) {
    return (
      <Layout titulo="Producto" atras>
        <Vacio icono="🔍" texto="No encontramos este producto." />
      </Layout>
    );
  }

  const p = producto;
  const ventaSemanal = p.ventas4sem;

  const guardarPrecio = async () => {
    const nuevo = Math.round(Number(precioTxt || '0'));
    if (!Number.isFinite(nuevo) || nuevo <= 0 || nuevo === p.precio) {
      setPrecioTxt(String(p.precio));
      return;
    }
    const anterior = p.precio;
    await actualizarPrecio(p.id, nuevo);
    await cargar();
    mostrarFranja('Precio actualizado', () => {
      actualizarPrecio(p.id, anterior).then(cargar);
    });
  };

  const confirmarRecibir = async () => {
    if (cantRecibir <= 0) {
      setHojaRecibir(false);
      return;
    }
    await recibirMercancia(p.id, cantRecibir);
    const cant = cantRecibir;
    setHojaRecibir(false);
    setCantRecibir(0);
    await cargar();
    mostrarFranja(`Recibió ${cant} unidades`, () => {
      ajustarStock(p.id, p.stock, 'Deshacer recepción').then(cargar);
    });
  };

  const confirmarAjuste = async (motivo: string) => {
    const anterior = p.stock;
    await ajustarStock(p.id, conteoReal, motivo);
    setHojaAjustar(false);
    await cargar();
    mostrarFranja('Conteo ajustado', () => {
      ajustarStock(p.id, anterior, 'Deshacer ajuste').then(cargar);
    });
  };

  const venderAhora = () => {
    agregarProducto(p);
    nav('/');
  };

  return (
    <Layout titulo={p.nombre} atras>
      <div className="tarjeta flex items-center gap-4 p-4">
        <ImagenProducto
          nombre={p.nombre}
          categoria={p.categoria}
          ean={p.ean}
          foto={p.foto}
          imagen={p.imagen}
          size={104}
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-bold leading-tight">{p.nombre}</h2>
          <p className="text-gray-500">{p.categoria}</p>
          {porAgotarse(p) && <span className="chip mt-1 bg-rojo text-white">Por agotarse</span>}
        </div>
      </div>

      {/* Precio editable inline */}
      <div className="tarjeta mt-3 p-4">
        <label className="mb-1 block text-base font-semibold text-gray-600">Precio de venta</label>
        <div className="flex items-center gap-2">
          <span className="text-cifra font-bold text-verde">$</span>
          <input
            className="input-grande flex-1 text-cifra font-bold tabular-nums"
            inputMode="numeric"
            value={precioTxt}
            onChange={(e) => setPrecioTxt(e.target.value.replace(/[^0-9]/g, ''))}
            onBlur={guardarPrecio}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
          />
        </div>
        <p className="mt-1 text-sm text-gray-500">Toque el número para cambiarlo. Se guarda solo.</p>
      </div>

      {/* Datos */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="tarjeta p-3 text-center">
          <div className="text-sm text-gray-500">En existencia</div>
          <div className="text-cifra font-bold">{p.stock <= 0 ? 'Agotado' : p.stock}</div>
        </div>
        <div className="tarjeta p-3 text-center">
          <div className="text-sm text-gray-500">Precio de compra</div>
          <div className="text-2xl font-bold">{p.precioCompra != null ? pesos(p.precioCompra) : '—'}</div>
        </div>
        <div className="tarjeta col-span-2 p-3 text-center">
          <div className="text-base text-gray-600">
            Vendió <span className="font-bold text-tinta">{ventaSemanal}</span> en 4 semanas
          </div>
        </div>
      </div>

      {/* Acciones rápidas */}
      <div className="mt-4 flex flex-col gap-2">
        <button onClick={() => setHojaRecibir(true)} className="btn-azul w-full text-xl">
          📥 Recibí mercancía
        </button>
        <button onClick={() => setHojaAjustar(true)} className="btn-gris w-full text-xl">
          🔢 Ajustar conteo
        </button>
        <button onClick={venderAhora} className="btn-principal mt-1">
          🛒 Vender este ahora
        </button>
      </div>

      {/* Hoja: recibir mercancía */}
      <HojaInferior abierto={hojaRecibir} onCerrar={() => setHojaRecibir(false)} titulo="Recibí mercancía">
        <p className="mb-2 text-lg">¿Cuántas unidades llegaron de {p.nombre}?</p>
        <TecladoNumerico valorInicial={0} comoPesos={false} onCambio={setCantRecibir} />
        <button onClick={confirmarRecibir} className="btn-principal mt-3">
          ✅ Sumar a existencias
        </button>
      </HojaInferior>

      {/* Hoja: ajustar conteo */}
      <HojaInferior abierto={hojaAjustar} onCerrar={() => setHojaAjustar(false)} titulo="Ajustar conteo">
        <p className="mb-2 text-lg">¿Cuántas hay de verdad en la tienda?</p>
        <TecladoNumerico valorInicial={p.stock} comoPesos={false} modoReemplazo onCambio={setConteoReal} />
        <p className="mb-2 mt-3 text-base font-semibold text-gray-600">¿Por qué cambió?</p>
        <div className="grid grid-cols-2 gap-2">
          {MOTIVOS.map((m) => (
            <button key={m} onClick={() => confirmarAjuste(m)} className="btn-gris min-h-toque text-lg">
              {m}
            </button>
          ))}
        </div>
      </HojaInferior>
    </Layout>
  );
}
