// ============================================================
// Respaldo — Respaldo sin internet (RNF-BAK). Exporta toda la tienda a un
// archivo y permite restaurarla en otro teléfono, sin depender de la nube.
// ============================================================
import { useRef, useState } from 'react';
import { Layout } from '../../ui/Layout';
import { useApp } from '../../state/AppContext';
import { descargarRespaldo, importarRespaldo } from '../../db/respaldo';
import { bipExito, bipError } from '../../lib/sonido';

export default function Respaldo() {
  const { recargarTienda } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState('');

  const exportar = async () => {
    const nombre = await descargarRespaldo();
    setEstado(`Se descargó el respaldo «${nombre}». Guárdelo en lugar seguro.`);
    bipExito();
  };

  const alElegirArchivo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const texto = await file.text();
    const r = await importarRespaldo(texto);
    if (r.ok) {
      setEstado(`✅ Respaldo restaurado: ${r.filas} registros.`);
      bipExito();
      await recargarTienda();
    } else {
      setEstado(`⚠️ ${r.error}`);
      bipError();
    }
  };

  return (
    <Layout titulo="Respaldo" atras nav={false}>
      <div className="flex flex-col gap-4">
        <div className="tarjeta p-4 text-lg">
          <p className="font-bold">💾 Su tienda, segura aunque no haya internet</p>
          <p className="mt-1 text-gray-600">
            Guarde una copia de todo (productos, ventas, fiados) en un archivo. Si cambia de teléfono o se daña, la
            restaura en minutos.
          </p>
        </div>

        <button onClick={exportar} className="btn-principal">
          ⬇️ Descargar respaldo
        </button>

        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={alElegirArchivo} />
        <button onClick={() => fileRef.current?.click()} className="btn-azul text-xl">
          ⬆️ Restaurar desde un archivo
        </button>

        {estado && (
          <div className="rounded-xl2 border-2 border-marca-200 bg-marca-50 px-4 py-3 text-base font-semibold text-marca-700">
            {estado}
          </div>
        )}

        <p className="px-2 text-center text-sm text-gray-500">
          Restaurar reemplaza los datos actuales por los del archivo. Úselo con cuidado.
        </p>
      </div>
    </Layout>
  );
}
