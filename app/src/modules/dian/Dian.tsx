import { useEffect, useState } from 'react';
import { Layout } from '../../ui/Layout';
import { Cargando, Vacio } from '../../ui/comunes';
import { getTienda, guardarTienda } from '../../db/repos';
import { listarDee } from '../../db/dian';
import { fechaCorta } from '../../lib/format';
import type { Tienda, DocumentoDee, EstadoDee } from '../../types';

const CHIP: Record<EstadoDee, { texto: string; clase: string }> = {
  pendiente: { texto: 'Pendiente', clase: 'bg-amarillo-franja text-tinta' },
  enviado: { texto: 'Enviado', clase: 'bg-verde text-white' },
  anulado: { texto: 'Anulado', clase: 'bg-rojo text-white' },
};

export default function Dian() {
  const [tienda, setTienda] = useState<Tienda | null | undefined>(undefined);
  const [docs, setDocs] = useState<DocumentoDee[]>([]);
  const [pidiendoNit, setPidiendoNit] = useState(false);
  const [nit, setNit] = useState('');

  async function recargar() {
    const t = await getTienda();
    setTienda(t ?? null);
    setNit(t?.nit ?? '');
    setDocs(await listarDee());
  }

  useEffect(() => {
    recargar();
  }, []);

  async function responderSi() {
    setPidiendoNit(true);
  }

  async function guardarObligado() {
    if (!tienda) return;
    await guardarTienda({ ...tienda, regimen: 'obligado_facturar', nit: nit.trim() || null });
    setPidiendoNit(false);
    await recargar();
  }

  async function responderNo() {
    if (!tienda) return;
    await guardarTienda({ ...tienda, regimen: 'no_responsable_iva' });
    setPidiendoNit(false);
    await recargar();
  }

  if (tienda === undefined) {
    return (
      <Layout titulo="Facturación DIAN" atras>
        <Cargando texto="Cargando…" />
      </Layout>
    );
  }

  const obligado = tienda?.regimen === 'obligado_facturar';

  return (
    <Layout titulo="Facturación DIAN" atras>
      {/* Régimen */}
      <div className="tarjeta mb-4 p-4">
        <p className="mb-3 text-xl font-bold">¿Su tienda factura más de $15 millones al mes?</p>

        {obligado ? (
          <div className="text-lg">
            <p className="font-bold text-verde">Sí, su tienda emite documentos a la DIAN.</p>
            {tienda?.nit && (
              <p className="mt-1 text-gray-600">
                NIT: <span className="font-bold">{tienda.nit}</span>
              </p>
            )}
            <button onClick={() => setPidiendoNit(true)} className="btn-gris mt-3 min-h-toque w-full text-lg">
              ✏️ Cambiar respuesta
            </button>
          </div>
        ) : pidiendoNit ? (
          <div>
            <p className="mb-2 text-lg text-gray-600">Escriba el NIT de su tienda:</p>
            <input
              className="input-grande mb-3"
              type="text"
              inputMode="numeric"
              placeholder="Ej: 900123456-7"
              value={nit}
              onChange={(e) => setNit(e.target.value)}
            />
            <button onClick={guardarObligado} className="btn-principal">
              ✅ Guardar
            </button>
            <button onClick={() => setPidiendoNit(false)} className="btn-gris mt-2 min-h-toque w-full text-lg">
              Cancelar
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2">
            <button onClick={responderSi} className="btn-verde min-h-toque text-xl">
              Sí
            </button>
            <button onClick={responderNo} className="btn-gris min-h-toque text-xl">
              No
            </button>
            <button onClick={responderNo} className="btn-gris min-h-toque text-xl">
              No estoy seguro
            </button>
            {tienda?.regimen === 'no_responsable_iva' && (
              <p className="mt-1 text-base text-gray-500">
                Su tienda está como no responsable de IVA. No necesita facturar electrónicamente.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Ambiente técnico */}
      <div className="mb-4">
        <span className="chip bg-gray-200 text-tinta">Ambiente: sandbox</span>
      </div>

      {/* Cola de transmisión */}
      <h2 className="mb-2 text-xl font-bold">Documentos a la DIAN</h2>
      <p className="mb-3 text-base text-gray-500">
        Los documentos se envían solitos cuando hay internet. Usted no tiene que hacer nada.
      </p>

      {docs.length === 0 ? (
        <Vacio icono="🧾" texto="Todavía no hay documentos para enviar." />
      ) : (
        <ul className="flex flex-col gap-2">
          {docs.map((d) => {
            const chip = CHIP[d.estado];
            return (
              <li key={d.id} className="tarjeta flex items-center justify-between gap-3 p-3">
                <div className="overflow-hidden">
                  <p className="truncate font-mono text-base">CUFE: {d.cufe.slice(0, 12)}…</p>
                  <p className="text-base text-gray-500">{fechaCorta(d.creadoEn)}</p>
                </div>
                <span className={`chip ${chip.clase}`}>{chip.texto}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Layout>
  );
}
