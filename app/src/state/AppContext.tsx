import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import type { Tienda } from '../types';
import { getTienda, getAjuste, setAjuste } from '../db/repos';
import { pendientes, iniciarSync, procesarCola } from '../db/sync';

interface Franja {
  id: number;
  texto: string;
  onDeshacer: () => void;
  segundos: number;
}

interface AppState {
  tienda: Tienda | undefined;
  cargando: boolean;
  recargarTienda: () => Promise<void>;
  modoAyudante: boolean;
  setModoAyudante: (v: boolean) => void;
  soloLectura: boolean; // modo Camilo (familiar)
  setSoloLectura: (v: boolean) => void;
  // Accesibilidad: confirmación hablada de cada venta/cambio/fiado.
  confirmacionHablada: boolean;
  setConfirmacionHablada: (v: boolean) => void;
  // "Ver más grande": factor de zoom global (1, 1.15, 1.3) sin entrar a ajustes.
  zoom: number;
  ciclarZoom: () => void;
  syncPendientes: number;
  refrescarSync: () => Promise<void>;
  // Franja amarilla "Deshacer"
  franja: Franja | null;
  mostrarFranja: (texto: string, onDeshacer: () => void, segundos?: number) => void;
  cerrarFranja: () => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [tienda, setTienda] = useState<Tienda | undefined>(undefined);
  const [cargando, setCargando] = useState(true);
  const [modoAyudante, setModoAyudanteState] = useState(false);
  const [soloLectura, setSoloLectura] = useState(false);
  const [syncPendientes, setSyncPendientes] = useState(0);
  const [franja, setFranja] = useState<Franja | null>(null);
  const [confirmacionHablada, setConfirmacionHabladaState] = useState(false);
  const [zoom, setZoom] = useState(1);

  const recargarTienda = useCallback(async () => {
    const t = await getTienda();
    setTienda(t);
  }, []);

  const refrescarSync = useCallback(async () => {
    setSyncPendientes(await pendientes());
  }, []);

  useEffect(() => {
    (async () => {
      await recargarTienda();
      setModoAyudanteState(await getAjuste('modoAyudante', false));
      setConfirmacionHabladaState(await getAjuste('confirmacionHablada', false));
      setZoom(await getAjuste('zoom', 1));
      await refrescarSync();
      setCargando(false);
      iniciarSync();
    })();
    const t = setInterval(refrescarSync, 8000);
    return () => clearInterval(t);
  }, [recargarTienda, refrescarSync]);

  // Aplica el zoom global escalando el tamaño base de fuente (rem) del documento.
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.fontSize = `${Math.round(16 * zoom)}px`;
    }
  }, [zoom]);

  const setModoAyudante = useCallback((v: boolean) => {
    setModoAyudanteState(v);
    setAjuste('modoAyudante', v);
  }, []);

  const setConfirmacionHablada = useCallback((v: boolean) => {
    setConfirmacionHabladaState(v);
    setAjuste('confirmacionHablada', v);
  }, []);

  const ciclarZoom = useCallback(() => {
    setZoom((z) => {
      const siguiente = z < 1.14 ? 1.15 : z < 1.29 ? 1.3 : 1;
      setAjuste('zoom', siguiente);
      return siguiente;
    });
  }, []);

  const mostrarFranja = useCallback((texto: string, onDeshacer: () => void, segundos = 30) => {
    setFranja({ id: Date.now(), texto, onDeshacer, segundos });
  }, []);
  const cerrarFranja = useCallback(() => setFranja(null), []);

  // Intentar sincronizar al volver a estar online.
  useEffect(() => {
    const onOnline = () => procesarCola().then(refrescarSync).catch(() => {});
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [refrescarSync]);

  return (
    <Ctx.Provider
      value={{
        tienda, cargando, recargarTienda, modoAyudante, setModoAyudante,
        soloLectura, setSoloLectura, syncPendientes, refrescarSync,
        confirmacionHablada, setConfirmacionHablada, zoom, ciclarZoom,
        franja, mostrarFranja, cerrarFranja,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useApp(): AppState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp fuera de AppProvider');
  return c;
}
