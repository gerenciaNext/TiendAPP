import { useState, type ReactNode } from 'react';

export function Avatar({ nombre, foto, size = 48 }: { nombre: string; foto?: string | null; size?: number }) {
  const inicial = nombre.trim().charAt(0).toUpperCase() || '?';
  const colores = ['bg-marca-500', 'bg-verde', 'bg-amarillo-borde', 'bg-rojo', 'bg-marca-700', 'bg-terracota-500'];
  const c = colores[(nombre.charCodeAt(0) || 0) % colores.length];
  // Si la foto del cliente/proveedor falla al cargar, caemos a la inicial de
  // color (igual que ImagenProducto), para no mostrar nunca el ícono de imagen
  // rota (A-07).
  const [falló, setFalló] = useState(false);
  if (foto && !falló) {
    return (
      <img
        src={foto}
        alt={nombre}
        onError={() => setFalló(true)}
        className="rounded-full object-cover ring-2 ring-white shadow-tarjeta"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className={`flex items-center justify-center rounded-full font-bold text-white shadow-tarjeta ${c}`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {inicial}
    </div>
  );
}

export function HojaInferior({ abierto, onCerrar, titulo, children }: { abierto: boolean; onCerrar: () => void; titulo?: string; children: ReactNode }) {
  if (!abierto) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50" onClick={onCerrar}>
      <div
        className="franja-entra max-h-[90vh] overflow-y-auto scrollbar-oculto rounded-t-3xl bg-humo p-5 pb-8 shadow-flotante"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-gray-300" />
        {titulo && <h2 className="mb-4 text-2xl font-bold text-tinta">{titulo}</h2>}
        {children}
      </div>
    </div>
  );
}

export function Vacio({ icono, texto }: { icono: string; texto: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
      <div className="flex h-24 w-24 items-center justify-center rounded-full bg-marca-50 text-6xl">{icono}</div>
      <p className="max-w-xs text-lg font-semibold text-gray-500">{texto}</p>
    </div>
  );
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-gray-500">
      <div className="h-12 w-12 animate-spin rounded-full border-4 border-marca-200 border-t-marca-600" />
      <p className="text-lg font-semibold">{texto}</p>
    </div>
  );
}

// Insignia/chip reutilizable y opcional. No reemplaza ningún export previo.
export function Insignia({
  texto,
  tono = 'azul',
}: {
  texto: string;
  tono?: 'azul' | 'terracota' | 'verde' | 'gris' | 'rojo';
}) {
  const tonos: Record<string, string> = {
    azul: 'bg-marca-50 text-marca-700',
    terracota: 'bg-terracota-50 text-terracota-700',
    verde: 'bg-verde/10 text-verde-oscuro',
    gris: 'bg-gray-100 text-gray-600',
    rojo: 'bg-rojo/10 text-rojo',
  };
  return <span className={`chip ${tonos[tono] ?? tonos.azul}`}>{texto}</span>;
}
