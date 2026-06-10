import { useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppContext';

export function Header({ titulo, atras }: { titulo: string; atras?: boolean }) {
  const nav = useNavigate();
  const { syncPendientes, soloLectura, modoAyudante, zoom, ciclarZoom } = useApp();
  return (
    <header className="sticky top-0 z-30 flex items-center gap-2 bg-marca-600 px-3 py-3 text-white shadow-tarjeta">
      {atras ? (
        <button
          onClick={() => nav(-1)}
          className="flex min-h-toque min-w-toque items-center justify-center rounded-full bg-white/15 px-4 text-lg font-bold active:bg-white/30"
          aria-label="Atrás"
        >
          ←
        </button>
      ) : (
        <span className="ml-1 inline-block h-7 w-2.5 rounded-full bg-terracota-500" aria-hidden="true" />
      )}
      <h1 className="flex-1 truncate text-xl font-bold">{titulo}</h1>
      {modoAyudante && <span className="chip bg-amarillo-franja text-tinta">Ayudante</span>}
      {soloLectura && <span className="chip bg-white/20">Solo lectura</span>}
      {syncPendientes > 0 && (
        <span className="chip bg-white/20" title="Operaciones por enviar">
          ⟳ {syncPendientes}
        </span>
      )}
      <button
        onClick={ciclarZoom}
        className="ml-1 flex min-h-toque min-w-toque items-center justify-center rounded-full bg-white/15 px-3 text-lg font-bold active:bg-white/30"
        aria-label="Ver más grande"
        title={`Ver más grande (${Math.round(zoom * 100)}%)`}
      >
        🔎{zoom > 1 ? '＋' : ''}
      </button>
      {!soloLectura && (
        <button
          onClick={() => nav('/ayuda')}
          className="ml-1 flex min-h-toque min-w-toque items-center justify-center rounded-full bg-white/15 px-3 text-lg font-bold active:bg-white/30"
          aria-label="Ayuda"
        >
          ?
        </button>
      )}
    </header>
  );
}
