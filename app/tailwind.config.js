/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta TiendAPP — azul marino (#1A365D) + terracota (#C05621).
        // Alto contraste, accesible a la luz del sol, moderno tipo Rappi.
        marca: {
          50: '#eef3fa',
          100: '#d7e3f2',
          200: '#b3c8e0',
          300: '#85a4c9',
          400: '#4f78a8',
          500: '#2a5a96',
          600: '#1A365D',
          700: '#142b4a',
          800: '#0f2038',
          900: '#0a1626',
        },
        // Acento cálido de marca (botones de acción, detalles).
        terracota: {
          50: '#fdf4ee',
          100: '#fae2d3',
          200: '#f3c2a3',
          300: '#ea9b6c',
          400: '#dd7440',
          500: '#C05621',
          600: '#a3481b',
          700: '#823916',
        },
        verde: {
          DEFAULT: '#15803d',
          claro: '#22c55e',
          oscuro: '#0f5b2e',
        },
        amarillo: {
          franja: '#fde047',
          borde: '#ca8a04',
          // Ámbar oscuro para texto sobre fondo claro: cumple WCAG AA (~5.4:1)
          // donde #ca8a04 quedaba corto en cuerpo de texto (A-04).
          texto: '#92600a',
        },
        rojo: {
          DEFAULT: '#dc2626',
          oscuro: '#991b1b',
        },
        tinta: '#111827',
        humo: '#f4f6f8',
      },
      fontSize: {
        // Tipografía grande por defecto (RNF accesibilidad)
        base: ['1.15rem', { lineHeight: '1.6rem' }],
        cifra: ['2.6rem', { lineHeight: '1', letterSpacing: '-0.02em' }],
        'cifra-xl': ['3.6rem', { lineHeight: '1', letterSpacing: '-0.02em' }],
      },
      minHeight: {
        toque: '56px', // mínimo táctil
        boton: '80px', // botones principales
      },
      minWidth: {
        toque: '56px',
      },
      boxShadow: {
        tarjeta: '0 2px 10px rgba(17, 24, 39, 0.08)',
        flotante: '0 6px 24px rgba(17, 24, 39, 0.18)',
      },
      borderRadius: {
        xl2: '1.25rem',
      },
    },
  },
  plugins: [],
};
