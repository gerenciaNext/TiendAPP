import { useMemo, useState } from 'react';
import { buscarMunicipios } from '../lib/municipios';
import { BotonVoz } from './BotonVoz';

// Selector de municipio grande y simple, 100% OFFLINE (usa el dataset DANE
// empaquetado). Muestra sugerencias tappables a medida que el tendero escribe.
export function MunicipioAutocomplete({
  valor,
  onSeleccionar,
  placeholder = 'Ej: Bucaramanga',
}: {
  valor: string;
  onSeleccionar: (nombre: string, departamento?: string) => void;
  placeholder?: string;
}) {
  const [texto, setTexto] = useState(valor);
  const [abierto, setAbierto] = useState(false);

  const sugerencias = useMemo(() => {
    if (texto.trim().length < 1) return [];
    return buscarMunicipios(texto, 8);
  }, [texto]);

  function escribir(t: string) {
    setTexto(t);
    setAbierto(true);
    // Mantenemos el valor "en crudo" sincronizado por si aún no toca una opción.
    onSeleccionar(t);
  }

  function elegir(nombre: string, departamento: string) {
    setTexto(nombre);
    setAbierto(false);
    onSeleccionar(nombre, departamento);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-end gap-2">
        <input
          className="input-grande text-2xl"
          value={texto}
          inputMode="text"
          autoFocus
          placeholder={placeholder}
          onChange={(e) => escribir(e.target.value)}
          onFocus={() => setAbierto(true)}
        />
        <BotonVoz etiqueta="Dictar municipio" onTexto={(t) => escribir(t)} />
      </div>

      {abierto && sugerencias.length > 0 && (
        <ul className="flex flex-col gap-2">
          {sugerencias.map((m) => (
            <li key={`${m.nombre}-${m.departamento}`}>
              <button
                type="button"
                onClick={() => elegir(m.nombre, m.departamento)}
                className="tarjeta flex w-full min-h-toque items-center gap-3 p-4 text-left active:scale-[0.99]"
              >
                <span className="text-2xl">📍</span>
                <span className="flex-1 leading-tight">
                  <span className="block text-xl font-bold text-tinta">{m.nombre}</span>
                  <span className="block text-base text-gray-500">{m.departamento}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
