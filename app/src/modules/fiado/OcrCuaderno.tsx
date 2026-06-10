// ============================================================
// OcrCuaderno — "Pase su cuaderno viejo a la app" (RF-FIA-06, REAL con GCP).
// Toma una foto del cuaderno de fiado en papel, la envía a Vision
// (documentTextDetection) y muestra una lista editable de { nombre, monto }
// para que el tendero confirme antes de crear los clientes y sus saldos.
// Si GCP no está disponible, cae a captura manual (el demo nunca falla).
// ============================================================
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { CamaraEnVivo } from '../../ui/CamaraEnVivo';
import { ocrCuaderno } from '../../api';
import { importarDelCuaderno, type FilaCuaderno } from '../../db/cuaderno';
import { pesos } from '../../lib/format';
import { bipExito, bipError } from '../../lib/sonido';

type Fase = 'foto' | 'revisar' | 'listo';

export default function OcrCuaderno() {
  const nav = useNavigate();
  const [fase, setFase] = useState<Fase>('foto');
  const [procesando, setProcesando] = useState(false);
  const [filas, setFilas] = useState<FilaCuaderno[]>([]);
  const [aviso, setAviso] = useState('');
  const [importados, setImportados] = useState(0);

  const procesarFoto = async (dataUrl: string) => {
    setProcesando(true);
    setAviso('');
    try {
      const res = await ocrCuaderno(dataUrl);
      if (res.disponible && res.clientes.length) {
        setFilas(res.clientes);
        bipExito();
      } else if (res.disponible) {
        setAviso('No reconocí nombres con montos. Puede agregarlos a mano.');
        setFilas([{ nombre: '', monto: 0 }]);
      } else {
        setAviso('Sin conexión al lector de cuadernos. Agréguelos a mano por ahora.');
        setFilas([{ nombre: '', monto: 0 }]);
        bipError();
      }
      setFase('revisar');
    } finally {
      setProcesando(false);
    }
  };

  const editar = (i: number, campo: keyof FilaCuaderno, valor: string) => {
    setFilas((prev) => {
      const copia = [...prev];
      copia[i] = { ...copia[i], [campo]: campo === 'monto' ? Number(valor.replace(/[^\d]/g, '')) || 0 : valor };
      return copia;
    });
  };

  const guardar = async () => {
    const validas = filas.filter((f) => f.nombre.trim() && f.monto > 0);
    if (!validas.length) {
      setAviso('Escriba al menos un cliente con su deuda.');
      return;
    }
    const creados = await importarDelCuaderno(validas);
    setImportados(creados.length);
    bipExito();
    setFase('listo');
  };

  if (fase === 'listo') {
    return (
      <Layout titulo="Cuaderno" atras nav={false}>
        <div className="flex flex-col items-center gap-4 py-10 text-center">
          <span className="text-7xl">📒✨</span>
          <h2 className="text-cifra font-extrabold text-verde">¡Listo!</h2>
          <p className="text-xl">
            Pasé {importados} {importados === 1 ? 'cliente' : 'clientes'} de su cuaderno a la app.
          </p>
          <button onClick={() => nav('/fiados', { replace: true })} className="btn-principal">
            Ver mis fiados
          </button>
        </div>
      </Layout>
    );
  }

  return (
    <Layout titulo="Pasar el cuaderno" atras nav={false}>
      <div className="flex flex-col gap-4 pb-6">
        {fase === 'foto' && (
          <>
            <div className="tarjeta p-4 text-lg">
              <p className="font-bold">📒 ➜ 📱 Pase su cuaderno de fiado a la app</p>
              <p className="mt-1 text-gray-600">
                Apunte la cámara a la hoja y tome la foto. La app lee los nombres y los montos; usted solo confirma.
              </p>
            </div>
            <CamaraEnVivo etiqueta="Tomar foto del cuaderno" onFoto={procesarFoto} procesando={procesando} />
          </>
        )}

        {fase === 'revisar' && (
          <>
            {aviso && (
              <div className="rounded-xl2 border-2 border-amarillo-borde bg-amarillo-franja px-4 py-3 text-base font-semibold text-tinta">
                {aviso}
              </div>
            )}
            <p className="text-lg font-bold">Revise y corrija lo que haga falta:</p>
            <div className="flex flex-col gap-2">
              {filas.map((f, i) => (
                <div key={i} className="tarjeta flex items-center gap-2 p-3">
                  <input
                    className="input-grande flex-1"
                    placeholder="Nombre o apodo"
                    value={f.nombre}
                    onChange={(e) => editar(i, 'nombre', e.target.value)}
                  />
                  <input
                    className="input-grande w-32 text-right tabular-nums"
                    inputMode="numeric"
                    placeholder="$0"
                    value={f.monto ? f.monto.toLocaleString('es-CO') : ''}
                    onChange={(e) => editar(i, 'monto', e.target.value)}
                  />
                  <button
                    onClick={() => setFilas((p) => p.filter((_, idx) => idx !== i))}
                    className="btn-rojo h-12 w-12 !px-0"
                    aria-label="Quitar"
                  >
                    🗑
                  </button>
                </div>
              ))}
            </div>
            <button onClick={() => setFilas((p) => [...p, { nombre: '', monto: 0 }])} className="btn-gris">
              ➕ Agregar otra fila
            </button>
            <div className="sticky bottom-0 -mx-3 border-t-2 border-gray-200 bg-white px-3 py-3">
              <p className="mb-2 text-center text-base text-gray-500">
                Total a importar: <b className="tabular-nums">{pesos(filas.reduce((s, f) => s + (f.monto || 0), 0))}</b>
              </p>
              <button onClick={guardar} className="btn-principal">
                ✓ Crear estos fiados
              </button>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
