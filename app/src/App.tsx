import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './state/AppContext';
import { CarritoProvider } from './state/CarritoContext';
import { FranjaDeshacer } from './ui/FranjaDeshacer';
import { Cargando } from './ui/comunes';

// Pantallas del arranque en caliente: cargan de una para que la app abra ya.
import Onboarding from './modules/onboarding/Onboarding';
import Ventas from './modules/ventas/Ventas';

// Pantallas secundarias / pesadas: se cargan bajo demanda (React.lazy) para
// aligerar el arranque en frío en un Galaxy A04 (F-16). Esto saca del bundle
// inicial el lector de barras (html5-qrcode), el generador de QR (qrcode),
// los reportes, proveedores y la cola DIAN.
const Cobrar = lazy(() => import('./modules/ventas/Cobrar'));
const VentasHoy = lazy(() => import('./modules/ventas/VentasHoy'));
const Escaneo = lazy(() => import('./modules/escaneo/Escaneo'));
const MiMercancia = lazy(() => import('./modules/inventario/MiMercancia'));
const DetalleProducto = lazy(() => import('./modules/inventario/DetalleProducto'));
const RecibirMercancia = lazy(() => import('./modules/inventario/RecibirMercancia'));
const AgregarProducto = lazy(() => import('./modules/inventario/AgregarProducto'));
const Fiados = lazy(() => import('./modules/fiado/Fiados'));
const FichaCliente = lazy(() => import('./modules/fiado/FichaCliente'));
const OcrCuaderno = lazy(() => import('./modules/fiado/OcrCuaderno'));
const Proveedores = lazy(() => import('./modules/proveedores/Proveedores'));
const HacerPedido = lazy(() => import('./modules/proveedores/HacerPedido'));
const FichaProveedor = lazy(() => import('./modules/proveedores/FichaProveedor'));
const Reportes = lazy(() => import('./modules/reportes/Reportes'));
const CierreCajaPag = lazy(() => import('./modules/reportes/CierreCaja'));
const Dian = lazy(() => import('./modules/dian/Dian'));
const Ayuda = lazy(() => import('./modules/ayuda/Ayuda'));
const Mas = lazy(() => import('./modules/ayuda/Mas'));
const Respaldo = lazy(() => import('./modules/ayuda/Respaldo'));
const TourGuiado = lazy(() => import('./modules/ayuda/TourGuiado'));
const Usuarios = lazy(() => import('./modules/usuarios/Usuarios'));
const VistaFamiliar = lazy(() => import('./modules/usuarios/VistaFamiliar'));

function Rutas() {
  const { tienda, cargando } = useApp();
  const loc = useLocation();

  if (cargando) return <Cargando texto="Abriendo su tienda…" />;

  // El enlace familiar (modo Camilo) es público y de solo lectura.
  if (loc.pathname.startsWith('/familia/')) {
    return (
      <Suspense fallback={<Cargando texto="Abriendo…" />}>
        <Routes>
          <Route path="/familia/:token" element={<VistaFamiliar />} />
        </Routes>
      </Suspense>
    );
  }

  // Sin tienda registrada → onboarding.
  if (!tienda || !tienda.onboardingCompleto) {
    return (
      <Routes>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="*" element={<Navigate to="/onboarding" replace />} />
      </Routes>
    );
  }

  return (
    <Suspense fallback={<Cargando texto="Abriendo…" />}>
      <Routes>
        <Route path="/" element={<Ventas />} />
        <Route path="/cobrar" element={<Cobrar />} />
        <Route path="/ventas-hoy" element={<VentasHoy />} />
        <Route path="/escaneo" element={<Escaneo />} />
        <Route path="/mi-mercancia" element={<MiMercancia />} />
        <Route path="/producto/:id" element={<DetalleProducto />} />
        <Route path="/recibir" element={<RecibirMercancia />} />
        <Route path="/agregar" element={<AgregarProducto />} />
        <Route path="/fiados" element={<Fiados />} />
        <Route path="/fiados/importar" element={<OcrCuaderno />} />
        <Route path="/fiados/:id" element={<FichaCliente />} />
        <Route path="/proveedores" element={<Proveedores />} />
        <Route path="/proveedores/:id" element={<FichaProveedor />} />
        <Route path="/pedir" element={<HacerPedido />} />
        <Route path="/reportes" element={<Reportes />} />
        <Route path="/cierre" element={<CierreCajaPag />} />
        <Route path="/dian" element={<Dian />} />
        <Route path="/ayuda" element={<Ayuda />} />
        <Route path="/mas" element={<Mas />} />
        <Route path="/respaldo" element={<Respaldo />} />
        <Route path="/tour" element={<TourGuiado />} />
        <Route path="/usuarios" element={<Usuarios />} />
        <Route path="/onboarding" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <AppProvider>
      <CarritoProvider>
        <FranjaDeshacer />
        <Rutas />
      </CarritoProvider>
    </AppProvider>
  );
}
