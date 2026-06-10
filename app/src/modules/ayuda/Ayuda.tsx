import { useState } from 'react';
import { Layout } from '../../ui/Layout';
import { Avatar } from '../../ui/comunes';
import { useApp } from '../../state/AppContext';

const TEMAS = [
  {
    titulo: 'Cómo cobro con Nequi',
    texto:
      'Cuando vaya a cobrar, toque "Nequi o QR". Muestre el código QR en la pantalla para que el cliente lo lea con su celular. Cuando le llegue la plata a su Nequi, toque "Listo".',
  },
  {
    titulo: 'Cómo apunto un fiado',
    texto:
      'Arme la venta como siempre y al cobrar toque "Le fié". Escoja el cliente o cree uno nuevo con su nombre. La deuda queda guardada en "Fiados".',
  },
  {
    titulo: 'Cómo pido al carro de Coca-Cola',
    texto:
      'Entre a "Pedir mercancía", escoja a Don José de Coca-Cola, marque lo que necesita y toque enviar. Le llega el pedido por WhatsApp al proveedor.',
  },
];

export default function Ayuda() {
  const { tienda } = useApp();
  const [abierto, setAbierto] = useState<number | null>(null);
  const [reportado, setReportado] = useState(false);

  const gestorNombre = tienda?.gestorNombre || 'María González';
  const gestorCiudad = tienda?.gestorCiudad || 'Bucaramanga';
  const gestorTelefono = tienda?.gestorTelefono || '3185551234';
  const waUrl = `https://wa.me/57${gestorTelefono.replace(/\D/g, '')}?text=${encodeURIComponent(
    `Hola ${gestorNombre.split(' ')[0]}, necesito ayuda con la caja.`,
  )}`;

  return (
    <Layout titulo="Ayuda" atras>
      {/* Tarjeta del gestor territorial */}
      <section className="tarjeta mb-4 p-4">
        <div className="flex items-center gap-3">
          <Avatar nombre={gestorNombre} size={64} />
          <div className="min-w-0 flex-1">
            <p className="text-xl font-extrabold leading-tight">{gestorNombre}</p>
            <p className="text-base text-gray-600">su acompañante en {gestorCiudad}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-2">
          <a href={`tel:${gestorTelefono}`} className="btn-verde w-full text-xl">
            📞 Llamar a {gestorNombre.split(' ')[0]}
          </a>
          <a href={waUrl} target="_blank" rel="noreferrer" className="btn-azul w-full text-xl">
            💬 Escribirle por WhatsApp
          </a>
        </div>
      </section>

      {/* Temas de ayuda */}
      <section className="mb-4">
        <h2 className="mb-2 px-1 text-xl font-bold text-marca-700">¿Cómo se hace?</h2>
        <ul className="flex flex-col gap-2">
          {TEMAS.map((t, i) => {
            const open = abierto === i;
            return (
              <li key={t.titulo} className="tarjeta overflow-hidden">
                <button
                  onClick={() => setAbierto(open ? null : i)}
                  className="flex w-full items-center justify-between gap-2 p-4 text-left"
                >
                  <span className="text-lg font-bold">{t.titulo}</span>
                  <span className="text-2xl text-marca-600">{open ? '−' : '+'}</span>
                </button>
                {open && <p className="px-4 pb-4 text-lg leading-relaxed text-gray-700">{t.texto}</p>}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Reportar un problema */}
      <section className="tarjeta p-4">
        <h2 className="text-xl font-bold">¿Algo no funciona?</h2>
        <p className="mt-1 mb-3 text-base text-gray-600">
          Le tomamos una foto de la pantalla y se la enviamos a {gestorNombre.split(' ')[0]} para que la
          revise.
        </p>
        {reportado ? (
          <p className="rounded-xl2 bg-verde/10 p-3 text-lg font-semibold text-verde">
            Listo, le enviamos el reporte a {gestorNombre.split(' ')[0]} con una captura de su pantalla.
          </p>
        ) : (
          <button onClick={() => setReportado(true)} className="btn-rojo w-full text-lg">
            ⚠️ Algo no funciona
          </button>
        )}
      </section>
    </Layout>
  );
}
