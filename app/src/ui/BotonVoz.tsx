import { useState } from 'react';
import { escuchar, vozDisponible } from '../lib/voz';
import { bipEscaneo } from '../lib/sonido';
import { contextoSeguro, mensajeMicInseguro } from '../lib/permisos';

// Botón de micrófono: dictado por voz con equivalente visual (RF-VEN-04).
// El dictado del navegador solo funciona en contexto seguro (https/localhost);
// si no, se avisa con calma y siempre queda el teclado como equivalente táctil.
export function BotonVoz({ onTexto, etiqueta }: { onTexto: (t: string) => void; etiqueta?: string }) {
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState('');

  const iniciar = () => {
    if (!contextoSeguro()) {
      setError(mensajeMicInseguro());
      return;
    }
    if (!vozDisponible()) {
      setError('Su teléfono no tiene dictado por voz. Escriba con el teclado.');
      return;
    }
    setError('');
    setEscuchando(true);
    bipEscaneo();
    escuchar({
      onResultado: (t) => onTexto(t),
      onFin: () => setEscuchando(false),
      onError: (e) => {
        setEscuchando(false);
        if (e === 'no-soportado') setError('Sin dictado por voz en este equipo. Escriba con el teclado.');
        else if (e === 'not-allowed') setError(mensajeMicInseguro());
        else setError('No entendí. Intente de nuevo o escriba.');
      },
    });
  };

  return (
    <div className="flex flex-col items-center">
      <button
        onClick={iniciar}
        aria-label={etiqueta ?? 'Hablar'}
        className={`btn min-h-toque min-w-toque px-4 text-2xl ${escuchando ? 'bg-rojo text-white latido' : 'bg-marca-100 text-marca-700'}`}
      >
        🎤
      </button>
      {escuchando && <span className="mt-1 text-xs text-rojo">Escuchando…</span>}
      {error && <span className="mt-1 max-w-[10rem] text-center text-xs text-rojo">{error}</span>}
    </div>
  );
}
