// ============================================================
// Taxonomía de categorías (es-CO) con icono y color de marca.
// Centraliza el ícono/color de cada categoría para chips, grillas y
// placeholders de imagen. Las claves coinciden con `categoria` del catálogo.
// ============================================================

export interface CategoriaMeta {
  icono: string; // emoji grande y reconocible
  color: string; // clase de fondo Tailwind para el chip/placeholder
}

// Orden sugerido para mostrar las categorías más vendidas primero.
export const CATEGORIAS_META: Record<string, CategoriaMeta> = {
  'Gaseosas': { icono: '🥤', color: 'bg-rojo' },
  'Aguas y jugos': { icono: '💧', color: 'bg-marca-500' },
  'Maltas y energizantes': { icono: '⚡', color: 'bg-amber-600' },
  'Cervezas': { icono: '🍺', color: 'bg-amber-700' },
  'Licores': { icono: '🥃', color: 'bg-rose-800' },
  'Lácteos': { icono: '🥛', color: 'bg-sky-500' },
  'Huevos y lácteos': { icono: '🥚', color: 'bg-sky-500' },
  'Panadería': { icono: '🍞', color: 'bg-terracota-500' },
  'Galletas': { icono: '🍪', color: 'bg-terracota-600' },
  'Dulces': { icono: '🍬', color: 'bg-pink-500' },
  'Mecato': { icono: '🍟', color: 'bg-orange-500' },
  'Granos y abarrotes': { icono: '🌾', color: 'bg-yellow-700' },
  'Abarrotes': { icono: '🛍️', color: 'bg-yellow-700' },
  'Café y chocolate': { icono: '☕', color: 'bg-amber-800' },
  'Enlatados': { icono: '🥫', color: 'bg-zinc-600' },
  'Salsas y condimentos': { icono: '🧂', color: 'bg-red-700' },
  'Aseo del hogar': { icono: '🧼', color: 'bg-teal-600' },
  'Hogar': { icono: '🏠', color: 'bg-teal-700' },
  'Aseo personal': { icono: '🪥', color: 'bg-cyan-600' },
  'Aseo': { icono: '🧴', color: 'bg-teal-600' },
  'Bebé': { icono: '🍼', color: 'bg-fuchsia-500' },
  'Cigarrillos': { icono: '🚬', color: 'bg-zinc-700' },
  'Papelería': { icono: '✏️', color: 'bg-indigo-600' },
  'Servicios': { icono: '📡', color: 'bg-marca-700' },
  'Varios': { icono: '🛒', color: 'bg-gray-500' },
};

const POR_DEFECTO: CategoriaMeta = { icono: '🛒', color: 'bg-gray-500' };

export function metaCategoria(categoria: string | null | undefined): CategoriaMeta {
  if (!categoria) return POR_DEFECTO;
  return CATEGORIAS_META[categoria] ?? POR_DEFECTO;
}

export function iconoCategoria(categoria: string | null | undefined): string {
  return metaCategoria(categoria).icono;
}

// Lista ordenada de categorías conocidas (para chips de filtro).
export const ORDEN_CATEGORIAS = Object.keys(CATEGORIAS_META);

export function ordenarCategorias(cats: string[]): string[] {
  return [...cats].sort((a, b) => {
    const ia = ORDEN_CATEGORIAS.indexOf(a);
    const ib = ORDEN_CATEGORIAS.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b, 'es');
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}
