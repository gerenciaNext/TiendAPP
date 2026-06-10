import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';

// Franja discreta de estado de sincronización (RF-BAK / Fase 7).
export function IndicadorSync() {
  const { syncPendientes } = useApp();
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (syncPendientes <= 0 && online) return null;

  const texto = syncPendientes > 0
    ? `${syncPendientes} ${syncPendientes === 1 ? 'cosa' : 'cosas'} por enviar. Cuando haya internet se envían solas.`
    : 'Sin internet. Puede seguir vendiendo, todo se guarda.';

  return (
    <div className="flex items-center gap-2 bg-amarillo-franja px-3 py-2 text-sm font-semibold text-tinta">
      <span>{online ? '⟳' : '✈️'}</span>
      <span className="flex-1">{texto}</span>
    </div>
  );
}
