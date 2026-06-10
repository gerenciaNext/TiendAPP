import { useNavigate } from 'react-router-dom';
import { Layout } from '../../ui/Layout';
import { useApp } from '../../state/AppContext';

const OPCIONES: { icono: string; texto: string; ruta: string }[] = [
  { icono: '➕', texto: 'Agregar producto', ruta: '/agregar' },
  { icono: '🚚', texto: 'Proveedores', ruta: '/proveedores' },
  { icono: '🧾', texto: 'Ventas de hoy', ruta: '/ventas-hoy' },
  { icono: '📥', texto: 'Recibí mercancía', ruta: '/recibir' },
  { icono: '🛻', texto: 'Pedir mercancía', ruta: '/pedir' },
  { icono: '📊', texto: 'Resumen del día', ruta: '/reportes' },
  { icono: '💰', texto: 'Cierre de caja', ruta: '/cierre' },
  { icono: '📒', texto: 'Pasar mi cuaderno', ruta: '/fiados/importar' },
  { icono: '📑', texto: 'Facturación DIAN', ruta: '/dian' },
  { icono: '👨‍👩‍👧', texto: 'Mi cuenta y familia', ruta: '/usuarios' },
  { icono: '💾', texto: 'Respaldo', ruta: '/respaldo' },
  { icono: '🎬', texto: 'Modo presentación', ruta: '/tour' },
  { icono: '🆘', texto: 'Ayuda', ruta: '/ayuda' },
  { icono: '📷', texto: 'Escanear', ruta: '/escaneo' },
];

export default function Mas() {
  const nav = useNavigate();
  const { confirmacionHablada, setConfirmacionHablada, zoom, ciclarZoom } = useApp();
  return (
    <Layout titulo="Más">
      {/* Atajos frecuentes: crear un proveedor queda a un toque desde aquí (A-05) */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <button
          onClick={() => nav('/proveedores', { state: { nuevo: true } })}
          className="btn-terracota min-h-toque text-lg"
        >
          ➕ Proveedor
        </button>
        <button onClick={() => nav('/agregar')} className="btn-azul min-h-toque text-lg">
          ➕ Producto
        </button>
      </div>

      {/* Accesibilidad */}
      <div className="tarjeta mb-4 flex flex-col gap-3 p-4">
        <p className="text-lg font-bold">Para ver y oír mejor</p>
        <button
          onClick={() => setConfirmacionHablada(!confirmacionHablada)}
          className={`btn min-h-toque w-full justify-between text-lg ${confirmacionHablada ? 'bg-verde text-white' : 'btn-gris'}`}
        >
          <span>🔊 Confirmación hablada</span>
          <span className="font-extrabold">{confirmacionHablada ? 'Activada' : 'Apagada'}</span>
        </button>
        <button onClick={ciclarZoom} className="btn-gris min-h-toque w-full justify-between text-lg">
          <span>🔎 Ver más grande</span>
          <span className="font-extrabold">{Math.round(zoom * 100)}%</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {OPCIONES.map((o) => (
          <button
            key={o.ruta}
            onClick={() => nav(o.ruta)}
            className="tarjeta flex min-h-[110px] flex-col items-center justify-center gap-2 p-3 text-center active:scale-[0.98]"
          >
            <span className="text-4xl">{o.icono}</span>
            <span className="text-lg font-bold leading-tight">{o.texto}</span>
          </button>
        ))}
      </div>
    </Layout>
  );
}
