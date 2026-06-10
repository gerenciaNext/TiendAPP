import { NavLink } from 'react-router-dom';

const items = [
  { to: '/', icono: '🛒', texto: 'Vender', exacto: true },
  { to: '/mi-mercancia', icono: '📦', texto: 'Mi mercancía' },
  { to: '/fiados', icono: '📒', texto: 'Fiados' },
  { to: '/mas', icono: '☰', texto: 'Más' },
];

export function NavInferior() {
  return (
    <nav className="sticky bottom-0 z-30 grid grid-cols-4 gap-1 border-t border-gray-100 bg-white px-2 pb-2 pt-1.5 shadow-flotante">
      {items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          end={it.exacto}
          className={({ isActive }) =>
            `group flex min-h-toque flex-col items-center justify-center gap-1 rounded-2xl py-1.5 text-sm font-semibold transition-colors duration-200 ${
              isActive ? 'text-marca-600' : 'text-gray-500 active:bg-gray-50'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={`flex h-9 w-14 items-center justify-center rounded-full text-2xl transition-all duration-200 ${
                  isActive ? 'scale-105 bg-marca-50' : 'scale-100 bg-transparent'
                }`}
              >
                {it.icono}
              </span>
              <span className="leading-none">{it.texto}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
