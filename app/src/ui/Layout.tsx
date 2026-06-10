import type { ReactNode } from 'react';
import { Header } from './Header';
import { NavInferior } from './NavInferior';
import { IndicadorSync } from './IndicadorSync';

// Layout estándar con header, contenido scrolleable y navegación inferior.
export function Layout({ titulo, atras, nav = true, children }: { titulo: string; atras?: boolean; nav?: boolean; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <Header titulo={titulo} atras={atras} />
      <IndicadorSync />
      <main className="flex-1 overflow-y-auto scrollbar-oculto p-4 pb-6">{children}</main>
      {nav && <NavInferior />}
    </div>
  );
}
