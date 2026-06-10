import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';

// Franja amarilla "DESHACER" — patrón sin modales de confirmación (RF-VEN-09).
export function FranjaDeshacer() {
  const { franja, cerrarFranja } = useApp();
  const [restante, setRestante] = useState(0);

  useEffect(() => {
    if (!franja) return;
    setRestante(franja.segundos);
    const t = setInterval(() => {
      setRestante((r) => {
        if (r <= 1) {
          clearInterval(t);
          cerrarFranja();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [franja, cerrarFranja]);

  if (!franja) return null;

  return (
    <div className="franja-entra fixed left-0 right-0 top-0 z-50 px-3 pt-3">
      <div className="mx-auto flex max-w-xl items-center gap-3 rounded-xl2 border-2 border-amarillo-borde bg-amarillo-franja px-4 py-3 shadow-flotante">
        <div className="flex-1 text-base font-semibold text-tinta">
          {franja.texto}
          <span className="ml-1 text-sm opacity-70">({restante}s)</span>
        </div>
        <button
          onClick={() => {
            franja.onDeshacer();
            cerrarFranja();
          }}
          className="btn bg-tinta px-5 text-lg text-white"
        >
          ↩ Deshacer
        </button>
      </div>
    </div>
  );
}
