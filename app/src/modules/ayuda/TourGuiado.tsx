// ============================================================
// TourGuiado — "Modo presentación: el día de Doña Rosa".
// Un recorrido guiado de un toque para la demostración ante el Ministerio,
// para que nunca dependa de improvisar. Cada paso lleva a la pantalla real.
// ============================================================
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { leerConVoz } from '../../api';

interface Paso {
  hora: string;
  icono: string;
  titulo: string;
  guion: string;
  accion: string;
  ruta: string;
}

const PASOS: Paso[] = [
  {
    hora: '5:00 a. m.',
    icono: '🌅',
    titulo: 'Primera venta del día',
    guion: 'Doña Rosa abre. Llega el primer cliente por un tinto y un pan. Ella cobra en segundos, sin calculadora.',
    accion: 'Hacer una venta rápida',
    ruta: '/',
  },
  {
    hora: '8:00 a. m.',
    icono: '📦',
    titulo: 'Llega la mercancía',
    guion: 'Pasa el de Coca-Cola. Doña Rosa recibe la mercancía y el inventario se actualiza solo.',
    accion: 'Recibir mercancía',
    ruta: '/recibir',
  },
  {
    hora: '5:00 p. m.',
    icono: '📒',
    titulo: 'Le fían a un vecino',
    guion: 'Don Luis pide fiado hasta el viernes. Queda anotado con su nombre, sin papelitos que se pierden.',
    accion: 'Registrar un fiado',
    ruta: '/fiados',
  },
  {
    hora: '9:00 p. m.',
    icono: '🌙',
    titulo: 'Cierre hablado del día',
    guion: 'Doña Rosa cierra. La app le cuenta en voz alta cuánto vendió y cuadra la caja por ella.',
    accion: 'Cerrar la caja',
    ruta: '/cierre',
  },
];

export default function TourGuiado() {
  const nav = useNavigate();
  const [i, setI] = useState(0);
  const paso = PASOS[i];

  return (
    <Layout titulo="Modo presentación" atras nav={false}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-center gap-2">
          {PASOS.map((_, idx) => (
            <span key={idx} className={`h-2.5 w-2.5 rounded-full ${idx === i ? 'bg-marca-600' : 'bg-gray-300'}`} />
          ))}
        </div>

        <div className="tarjeta flex flex-col items-center gap-3 p-6 text-center">
          <span className="text-6xl">{paso.icono}</span>
          <span className="chip bg-amarillo-franja text-tinta">{paso.hora}</span>
          <h2 className="text-2xl font-extrabold">{paso.titulo}</h2>
          <p className="text-lg text-gray-600">{paso.guion}</p>
          <button
            onClick={() => leerConVoz(paso.guion).catch(() => {})}
            className="btn-gris"
            aria-label="Leer en voz alta"
          >
            🔊 Que me lo lea
          </button>
        </div>

        <button onClick={() => nav(paso.ruta)} className="btn-principal">
          ▶ {paso.accion}
        </button>

        <div className="flex gap-2">
          <button onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0} className="btn-gris flex-1 disabled:opacity-40">
            ← Anterior
          </button>
          {i < PASOS.length - 1 ? (
            <button onClick={() => setI((v) => v + 1)} className="btn-azul flex-[2]">
              Siguiente paso →
            </button>
          ) : (
            <button onClick={() => nav('/', { replace: true })} className="btn-verde flex-[2]">
              ✓ Terminar recorrido
            </button>
          )}
        </div>
      </div>
    </Layout>
  );
}
