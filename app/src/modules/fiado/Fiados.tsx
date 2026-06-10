import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { Avatar, Cargando, HojaInferior, Vacio } from '../../ui/comunes';
import { BotonVoz } from '../../ui/BotonVoz';
import { clientesConSaldo, crearCliente, resumenCartera, type Cartera } from '../../db/fiado';
import { pesos, diasDesde } from '../../lib/format';
import { bipExito } from '../../lib/sonido';
import type { ClienteFiado } from '../../types';

interface BarraEdad {
  etiqueta: string;
  monto: number;
  color: string;
}

export default function Fiados() {
  const nav = useNavigate();
  const [cartera, setCartera] = useState<Cartera | null>(null);
  const [clientes, setClientes] = useState<ClienteFiado[] | null>(null);
  const [busqueda, setBusqueda] = useState('');

  // Hoja "Añadir cliente".
  const [hojaNuevo, setHojaNuevo] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoTel, setNuevoTel] = useState('');
  const [guardando, setGuardando] = useState(false);

  async function recargar() {
    setCartera(await resumenCartera());
    setClientes(await clientesConSaldo());
  }

  useEffect(() => {
    recargar();
  }, []);

  function abrirNuevo() {
    setNuevoNombre('');
    setNuevoTel('');
    setHojaNuevo(true);
  }

  async function guardarNuevo() {
    const nombre = nuevoNombre.trim();
    if (!nombre || guardando) return;
    setGuardando(true);
    const c = await crearCliente(nombre, null, nuevoTel.trim() || null);
    bipExito();
    setGuardando(false);
    setHojaNuevo(false);
    nav(`/fiados/${c.id}`);
  }

  const barras: BarraEdad[] = useMemo(() => {
    const s = cartera?.segmentos ?? { menor30: 0, d30a60: 0, d60a90: 0, mayor90: 0 };
    return [
      { etiqueta: 'Menos de 30 días', monto: s.menor30, color: 'bg-verde' },
      { etiqueta: 'Entre 30 y 60 días', monto: s.d30a60, color: 'bg-amarillo-franja' },
      { etiqueta: 'Entre 60 y 90 días', monto: s.d60a90, color: 'bg-orange-500' },
      { etiqueta: 'Más de 90 días', monto: s.mayor90, color: 'bg-rojo' },
    ];
  }, [cartera]);

  const maxBarra = Math.max(1, ...barras.map((b) => b.monto));

  const filtrados = useMemo(() => {
    if (!clientes) return [];
    const q = busqueda.trim().toLowerCase();
    if (!q) return clientes;
    return clientes.filter((c) => c.nombre.toLowerCase().includes(q));
  }, [clientes, busqueda]);

  return (
    <Layout titulo="Fiados">
      {/* Total de la cartera */}
      <div className="tarjeta mb-4 p-4">
        <p className="text-lg text-gray-500">Le deben en total</p>
        <p className="text-cifra-xl font-bold text-marca-700 tabular-nums">
          {pesos(cartera?.total ?? 0)}
        </p>
      </div>

      {/* Añadir cliente: acción principal, bien visible */}
      <button onClick={abrirNuevo} className="btn-terracota mb-3 w-full text-2xl">
        ➕ Añadir cliente
      </button>

      {/* Pasar el cuaderno viejo (OCR) */}
      <button onClick={() => nav('/fiados/importar')} className="btn-azul mb-4 w-full text-lg">
        📒➜📱 Pasar mi cuaderno viejo
      </button>

      {/* Antigüedad de la cartera */}
      {(cartera?.total ?? 0) > 0 && (
        <div className="tarjeta mb-4 p-4">
          <p className="mb-3 text-lg font-bold">¿Hace cuánto le deben?</p>
          <div className="flex flex-col gap-3">
            {barras.map((b) => (
              <div key={b.etiqueta}>
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <span className="text-base text-gray-600">{b.etiqueta}</span>
                  <span className="text-xl font-bold tabular-nums">{pesos(b.monto)}</span>
                </div>
                <div className="h-5 w-full overflow-hidden rounded-full bg-gray-100">
                  <div
                    className={`h-full rounded-full ${b.color}`}
                    style={{ width: `${b.monto > 0 ? Math.max(8, (b.monto / maxBarra) * 100) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Buscador */}
      <input
        className="input-grande mb-4"
        type="text"
        inputMode="search"
        placeholder="Buscar un cliente…"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
      />

      {/* Lista de clientes con saldo */}
      {clientes == null ? (
        <Cargando texto="Cargando fiados…" />
      ) : filtrados.length === 0 ? (
        <Vacio icono="😌" texto={busqueda ? 'No encontró ese cliente.' : 'Nadie le debe en este momento.'} />
      ) : (
        <ul className="flex flex-col gap-2">
          {filtrados.map((c) => {
            const dias = diasDesde(c.ultimaActividad);
            return (
              <li key={c.id}>
                <button
                  onClick={() => nav(`/fiados/${c.id}`)}
                  className="tarjeta flex w-full items-center gap-3 p-3 text-left active:scale-[0.99]"
                >
                  <Avatar nombre={c.nombre} foto={c.foto} size={52} />
                  <div className="flex-1 overflow-hidden">
                    <p className="truncate text-xl font-bold">{c.nombre}</p>
                    {dias > 60 ? (
                      <span className="text-base font-semibold text-rojo">Hace más de 2 meses</span>
                    ) : dias > 30 ? (
                      <span className="text-base font-semibold text-amarillo-texto">Hace más de un mes</span>
                    ) : null}
                  </div>
                  <span className="text-cifra font-bold tabular-nums text-marca-700">{pesos(c.saldo)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Hoja: Añadir cliente */}
      <HojaInferior abierto={hojaNuevo} onCerrar={() => setHojaNuevo(false)} titulo="Añadir un cliente">
        <p className="mb-2 font-bold">¿Cómo le dicen?</p>
        <div className="mb-4 flex items-end gap-2">
          <input
            className="input-grande text-xl"
            value={nuevoNombre}
            inputMode="text"
            autoFocus
            placeholder="Ej: Doña Rosa, el de la esquina…"
            onChange={(e) => setNuevoNombre(e.target.value)}
          />
          <BotonVoz etiqueta="Dictar el apodo" onTexto={(t) => setNuevoNombre(t)} />
        </div>

        <p className="mb-2 font-bold">Teléfono (opcional)</p>
        <input
          className="input-grande mb-4 text-xl"
          type="tel"
          inputMode="tel"
          value={nuevoTel}
          placeholder="Ej: 3001234567"
          onChange={(e) => setNuevoTel(e.target.value.replace(/\D/g, '').slice(0, 10))}
        />

        <button
          onClick={guardarNuevo}
          disabled={!nuevoNombre.trim() || guardando}
          className="btn-principal disabled:opacity-40"
        >
          ✅ Guardar cliente
        </button>
      </HojaInferior>
    </Layout>
  );
}
