import { useState } from 'react';
import { Layout } from '../../ui/Layout';
import { useApp } from '../../state/AppContext';
import { guardarTienda } from '../../db/repos';
import { apiFetch } from '../../lib/api';

export default function Usuarios() {
  const { tienda, recargarTienda, modoAyudante, setModoAyudante, mostrarFranja } = useApp();

  const [pin, setPin] = useState(tienda?.pin ?? '');
  const [enlace, setEnlace] = useState('');
  const [copiado, setCopiado] = useState(false);

  if (!tienda) {
    return (
      <Layout titulo="Mi cuenta y familia" atras>
        <p className="p-4 text-lg text-gray-500">Cargando su cuenta…</p>
      </Layout>
    );
  }

  const guardarPin = async () => {
    const limpio = pin.replace(/\D/g, '').slice(0, 4);
    await guardarTienda({ ...tienda, pin: limpio || null });
    await recargarTienda();
    mostrarFranja(limpio ? 'Clave guardada.' : 'Clave quitada.', () => {});
  };

  const generarEnlace = () => {
    const token = crypto.randomUUID().slice(0, 8);
    const url = `${location.origin}/familia/${token}`;
    setEnlace(url);
    setCopiado(false);
    // Registrar el token en el servidor para que el familiar lo pueda abrir
    // desde su propio teléfono. Best-effort: si no hay internet, igual se
    // muestra el enlace y el servidor lo aceptará cuando sincronice.
    apiFetch('/familia', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    }).catch(() => {});
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };

  const mensajeWa = encodeURIComponent(
    `Le comparto el acceso de solo lectura a la tienda ${tienda.nombre}. Sirve por 7 días: ${enlace}`,
  );
  const waUrl = `https://wa.me/?text=${mensajeWa}`;

  return (
    <Layout titulo="Mi cuenta y familia" atras>
      {/* Datos de la tienda */}
      <section className="tarjeta mb-4 p-4">
        <h2 className="mb-2 text-xl font-bold text-marca-700">Mi tienda</h2>
        <p className="text-2xl font-extrabold">{tienda.nombre}</p>
        <p className="mt-1 text-lg text-gray-600">{tienda.dueno}</p>
        <p className="text-lg text-gray-600">📍 {tienda.municipio}</p>
        <p className="text-lg text-gray-600">📞 {tienda.telefono}</p>
      </section>

      {/* Modo ayudante */}
      <section className="tarjeta mb-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1">
            <h2 className="text-xl font-bold">Modo ayudante</h2>
            <p className="mt-1 text-base text-gray-600">
              Las ventas quedan marcadas como hechas por el ayudante.
            </p>
          </div>
          <button
            onClick={() => setModoAyudante(!modoAyudante)}
            aria-label="Activar modo ayudante"
            className={`relative h-10 w-[72px] shrink-0 rounded-full transition ${modoAyudante ? 'bg-verde' : 'bg-gray-300'}`}
          >
            <span
              className={`absolute top-1 h-8 w-8 rounded-full bg-white shadow transition-all ${modoAyudante ? 'left-[34px]' : 'left-1'}`}
            />
          </button>
        </div>
        {modoAyudante && (
          <p className="mt-3 rounded-xl2 bg-amarillo-franja/40 p-2 text-base font-semibold text-tinta">
            Está activo el modo ayudante.
          </p>
        )}
      </section>

      {/* PIN opcional */}
      <section className="tarjeta mb-4 p-4">
        <h2 className="text-xl font-bold">Clave de 4 números (opcional)</h2>
        <p className="mt-1 mb-3 text-base text-gray-600">Solo se pide en la noche, para proteger su caja.</p>
        <div className="flex items-center gap-3">
          <input
            value={pin}
            inputMode="numeric"
            maxLength={4}
            placeholder="• • • •"
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            className="input-grande w-40 text-center text-3xl tracking-[0.4em]"
          />
          <button onClick={guardarPin} className="btn-azul flex-1 text-lg">
            💾 Guardar
          </button>
        </div>
      </section>

      {/* Compartir con la familia (modo Camilo) */}
      <section className="tarjeta mb-4 p-4">
        <h2 className="text-xl font-bold text-marca-700">Compartir con mi familia</h2>
        <p className="mt-1 mb-3 text-base text-gray-600">
          Genere un enlace para que su hijo vea las cuentas de la tienda. Es de solo lectura: él no puede
          cambiar nada. Sirve por 7 días.
        </p>
        {!enlace ? (
          <button onClick={generarEnlace} className="btn-verde w-full text-lg">
            👨‍👦 Generar enlace para mi hijo
          </button>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="break-all rounded-xl2 border-2 border-gray-200 bg-humo p-3 text-base font-semibold text-marca-700">
              {enlace}
            </div>
            <div className="flex gap-2">
              <button onClick={copiar} className="btn-gris flex-1 text-lg">
                {copiado ? '✅ Copiado' : '📋 Copiar'}
              </button>
              <a href={waUrl} target="_blank" rel="noreferrer" className="btn-verde flex-1 text-lg">
                💬 Enviar por WhatsApp
              </a>
            </div>
            <button onClick={generarEnlace} className="mx-auto text-base font-semibold text-gray-500 underline">
              Generar otro enlace
            </button>
          </div>
        )}
      </section>
    </Layout>
  );
}
