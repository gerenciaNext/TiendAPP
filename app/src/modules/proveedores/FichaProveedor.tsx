import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { Avatar, Vacio, Cargando } from '../../ui/comunes';
import {
  getProveedor,
  pedidosDeProveedor,
  cambiarEstadoPedido,
  waLink,
  telLink,
} from '../../db/proveedores';
import { useApp } from '../../state/AppContext';
import { pesos, fechaCorta } from '../../lib/format';
import type { Proveedor, PedidoProveedor, EstadoPedido } from '../../types';

const ETIQUETA_ESTADO: Record<EstadoPedido, string> = {
  enviado: 'Enviado',
  recibido: 'Recibido',
  pagado: 'Pagado',
};

const COLOR_ESTADO: Record<EstadoPedido, string> = {
  enviado: 'bg-amarillo-franja text-tinta',
  recibido: 'bg-marca-100 text-marca-700',
  pagado: 'bg-verde text-white',
};

export default function FichaProveedor() {
  const { id } = useParams();
  const nav = useNavigate();
  const { mostrarFranja } = useApp();
  const [proveedor, setProveedor] = useState<Proveedor | null | undefined>(undefined);
  const [pedidos, setPedidos] = useState<PedidoProveedor[]>([]);

  const cargar = async () => {
    if (!id) return;
    const pr = await getProveedor(id);
    setProveedor(pr ?? null);
    if (pr) setPedidos(await pedidosDeProveedor(id));
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (proveedor === undefined) {
    return (
      <Layout titulo="Proveedor" atras>
        <Cargando />
      </Layout>
    );
  }
  if (proveedor === null) {
    return (
      <Layout titulo="Proveedor" atras>
        <Vacio icono="🔍" texto="No encontramos este proveedor." />
      </Layout>
    );
  }

  const pr = proveedor;
  const tel = (pr.telefono ?? '').replace(/[^0-9]/g, '');
  const tratamiento = pr.empresa || pr.nombre;
  const mensajePedido = `Hola ${tratamiento}, le hago un pedido para mi tienda: `;

  const cambiar = async (pedido: PedidoProveedor, estado: EstadoPedido) => {
    const anterior = pedido.estado;
    await cambiarEstadoPedido(pedido.id, estado);
    await cargar();
    mostrarFranja(`Pedido marcado como ${ETIQUETA_ESTADO[estado].toLowerCase()}`, () => {
      cambiarEstadoPedido(pedido.id, anterior).then(cargar);
    });
  };

  return (
    <Layout titulo={pr.nombre} atras>
      <div className="tarjeta flex items-center gap-4 p-4">
        <Avatar nombre={pr.nombre} foto={pr.foto} size={72} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-2xl font-bold">{pr.nombre}</h2>
          {pr.empresa && <p className="truncate text-gray-500">{pr.empresa}</p>}
          {pr.telefono && <p className="text-gray-500">{pr.telefono}</p>}
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2">
        {tel ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => window.open(waLink(pr.telefono, mensajePedido), '_blank')}
              className="btn-verde text-xl"
            >
              💬 Escribir por WhatsApp
            </button>
            <a href={telLink(pr.telefono)} className="btn-azul text-xl">
              📞 Llamar
            </a>
          </div>
        ) : (
          <div className="tarjeta bg-humo p-3 text-center text-base text-gray-500">
            Este proveedor no tiene teléfono guardado. Agréguele el número para
            escribirle o llamarlo.
          </div>
        )}

        <button
          onClick={() => nav('/pedir', { state: { proveedorId: pr.id } })}
          className="btn-terracota w-full text-xl"
        >
          📦 Pedir mercancía
        </button>
      </div>

      <h3 className="mb-2 mt-5 text-xl font-bold">Pedidos anteriores</h3>
      {pedidos.length === 0 ? (
        <Vacio icono="🧾" texto="Todavía no le ha hecho pedidos a este proveedor." />
      ) : (
        <ul className="flex flex-col gap-2">
          {pedidos.map((pe) => (
            <li key={pe.id} className="tarjeta p-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-base font-semibold text-gray-600">{fechaCorta(pe.creadoEn)}</span>
                <span className={`chip ${COLOR_ESTADO[pe.estado]}`}>{ETIQUETA_ESTADO[pe.estado]}</span>
              </div>
              <p className="text-base text-tinta">
                {pe.items.map((i) => `${i.cantidad} ${i.nombre}`).join(', ')}
              </p>
              <div className="mt-1 text-lg font-bold text-verde">{pesos(pe.totalEstimado)}</div>

              {pe.estado !== 'pagado' && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {pe.estado === 'enviado' && (
                    <button onClick={() => cambiar(pe, 'recibido')} className="btn-azul text-lg">
                      📥 Ya lo recibí
                    </button>
                  )}
                  <button
                    onClick={() => cambiar(pe, 'pagado')}
                    className={`btn-verde text-lg ${pe.estado === 'enviado' ? '' : 'col-span-2'}`}
                  >
                    💵 Ya lo pagué
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Layout>
  );
}
