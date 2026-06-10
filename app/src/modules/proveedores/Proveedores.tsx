import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { Avatar, HojaInferior, Vacio, Cargando } from '../../ui/comunes';
import { BotonVoz } from '../../ui/BotonVoz';
import {
  listarProveedores,
  crearProveedor,
  PROVEEDORES_SUGERIDOS,
} from '../../db/proveedores';
import type { Proveedor } from '../../types';

export default function Proveedores() {
  const nav = useNavigate();
  const location = useLocation();
  const [proveedores, setProveedores] = useState<Proveedor[] | null>(null);
  // Si llegan aquí desde el atajo "+ Proveedor" (state.nuevo), abrir directo la
  // hoja de "Nuevo proveedor" para que crear un proveedor quede a ≤2 toques (A-05).
  const [hoja, setHoja] = useState(Boolean((location.state as { nuevo?: boolean } | null)?.nuevo));
  const [nombre, setNombre] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [telefono, setTelefono] = useState('');

  const cargar = () => listarProveedores().then(setProveedores);

  useEffect(() => {
    cargar();
  }, []);

  const guardar = async () => {
    if (!nombre.trim()) return;
    await crearProveedor({
      nombre: nombre.trim(),
      empresa: empresa.trim() || undefined,
      telefono: telefono.trim() || undefined,
    });
    setHoja(false);
    setNombre('');
    setEmpresa('');
    setTelefono('');
    await cargar();
  };

  return (
    <Layout titulo="Proveedores">
      <button onClick={() => nav('/pedir')} className="btn-principal mb-3 w-full text-xl">
        📦 Pedir mercancía
      </button>

      <button onClick={() => setHoja(true)} className="btn-terracota mb-4 w-full text-xl">
        ➕ Nuevo proveedor
      </button>

      {proveedores === null ? (
        <Cargando />
      ) : proveedores.length === 0 ? (
        <Vacio icono="🚚" texto="Aún no tiene proveedores. Agregue el primero con el botón de arriba." />
      ) : (
        <ul className="flex flex-col gap-2">
          {proveedores.map((pr) => (
            <li key={pr.id}>
              <button
                onClick={() => nav(`/proveedores/${pr.id}`)}
                className="tarjeta flex w-full items-center gap-3 p-3 text-left active:scale-[0.99]"
              >
                <Avatar nombre={pr.nombre} foto={pr.foto} size={52} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-lg font-bold">{pr.nombre}</div>
                  {pr.empresa && <div className="truncate text-base text-gray-500">{pr.empresa}</div>}
                </div>
                <span className="text-2xl text-gray-300">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <HojaInferior abierto={hoja} onCerrar={() => setHoja(false)} titulo="Nuevo proveedor">
        <datalist id="empresas-sugeridas">
          {PROVEEDORES_SUGERIDOS.map((s) => (
            <option key={s.empresa} value={s.empresa} />
          ))}
        </datalist>
        <label className="mb-1 block text-base font-semibold text-gray-600">Nombre</label>
        <div className="mb-3 flex items-start gap-2">
          <input
            className="input-grande flex-1"
            placeholder="Ej: Don José"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
          <BotonVoz
            etiqueta="Dictar el nombre"
            onTexto={(t) => setNombre(t)}
          />
        </div>
        <label className="mb-1 block text-base font-semibold text-gray-600">Empresa</label>
        <input
          className="input-grande mb-3"
          list="empresas-sugeridas"
          placeholder="Ej: Coca-Cola FEMSA"
          value={empresa}
          onChange={(e) => setEmpresa(e.target.value)}
        />
        <label className="mb-1 block text-base font-semibold text-gray-600">Teléfono</label>
        <input
          className="input-grande mb-4"
          inputMode="tel"
          placeholder="Ej: 3001234567"
          value={telefono}
          onChange={(e) => setTelefono(e.target.value)}
        />
        <button onClick={guardar} className="btn-principal">
          ✅ Guardar proveedor
        </button>
      </HojaInferior>
    </Layout>
  );
}
