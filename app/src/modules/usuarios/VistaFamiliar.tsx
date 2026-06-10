import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getTienda, listarProductos } from '../../db/repos';
import { resumenDelDia } from '../../db/reportes';
import { resumenCartera } from '../../db/fiado';
import { apiFetch } from '../../lib/api';
import { pesos } from '../../lib/format';
import { Cargando } from '../../ui/comunes';

// Datos de solo lectura, normalizados desde el servidor o desde la base local.
interface VistaDatos {
  tiendaNombre: string;
  total: number;
  numVentas: number;
  efectivo: number;
  qr: number;
  carteraTotal: number;
  productos: { nombre: string; precio: number }[];
}

type Estado = 'cargando' | 'invalido' | 'listo';

// RF-USU-03: vista familiar de SOLO LECTURA ("modo Camilo"). Sin botones de acción.
// Lee del servidor con el token del enlace para que el familiar pueda verla
// desde su propio teléfono (sin la base local de la tienda). Si el token ya no
// sirve, lo dice con claridad. Si no hay internet pero el equipo tiene la
// tienda local (la dueña en su propio celular), cae a los datos locales.
export default function VistaFamiliar() {
  const { token = '' } = useParams<{ token: string }>();

  const [estado, setEstado] = useState<Estado>('cargando');
  const [datos, setDatos] = useState<VistaDatos | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      // 1) Intentar con el servidor usando el token del enlace.
      try {
        const r = await apiFetch(`/familia/${encodeURIComponent(token)}`, {}, 6000);
        const j = await r.json();
        if (!vivo) return;
        if (j?.ok === false && !j?.degradado) {
          // Token inválido, vencido o revocado (no es modo degradado).
          setEstado('invalido');
          return;
        }
        // Si el servidor está en modo degradado (ok:false + degradado:true),
        // no es un token inválido: seguimos al fallback local de abajo.
        // Respuesta válida con datos del servidor (no degradada).
        if (j?.ok && j?.resumen && !j?.degradado) {
          const pm = (j.resumen.porMetodo ?? {}) as Record<string, number>;
          setDatos({
            tiendaNombre: j.tienda?.nombre ?? 'la tienda',
            total: j.resumen.total ?? 0,
            numVentas: j.resumen.numVentas ?? 0,
            efectivo: pm['efectivo'] ?? 0,
            qr: pm['qr'] ?? 0,
            carteraTotal: j.carteraTotal ?? 0,
            productos: Array.isArray(j.productos) ? j.productos : [],
          });
          setEstado('listo');
          return;
        }
      } catch {
        /* sin conexión: probamos con los datos locales */
      }

      // 2) Fallback offline: usar la base local si este equipo tiene la tienda.
      const t = await getTienda();
      if (!vivo) return;
      if (t) {
        const resumen = await resumenDelDia();
        const cartera = await resumenCartera();
        const productos = (await listarProductos())
          .filter((p) => p.activo)
          .slice(0, 12)
          .map((p) => ({ nombre: p.nombre, precio: p.precio }));
        if (!vivo) return;
        setDatos({
          tiendaNombre: t.nombre,
          total: resumen.total,
          numVentas: resumen.numVentas,
          efectivo: resumen.porMetodo['efectivo'] ?? 0,
          qr: resumen.porMetodo['qr'] ?? 0,
          carteraTotal: cartera.total,
          productos,
        });
        setEstado('listo');
        return;
      }

      // 3) Ni servidor ni datos locales: no se pudo abrir.
      setEstado('invalido');
    })();
    return () => {
      vivo = false;
    };
  }, [token]);

  if (estado === 'cargando') {
    return (
      <div className="flex h-full items-center justify-center bg-humo">
        <Cargando texto="Abriendo la vista de la familia…" />
      </div>
    );
  }

  // Token inválido / vencido / revocado, o sin forma de cargar la tienda.
  if (estado === 'invalido' || !datos) {
    return (
      <div className="flex h-full flex-col bg-humo">
        <div className="bg-marca-600 px-4 py-3 text-center text-white">
          <p className="text-lg font-bold">Enlace de solo lectura</p>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="text-6xl">🔒</div>
          <h1 className="text-2xl font-extrabold text-tinta">Este enlace ya no está disponible</h1>
          <p className="max-w-xs text-lg text-gray-600">
            Pídale uno nuevo a la persona que se lo compartió. Los enlaces sirven por 7 días y luego
            se vencen por seguridad.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-humo">
      {/* Banner de solo lectura */}
      <div className="sticky top-0 z-30 bg-marca-600 px-4 py-3 text-white shadow-tarjeta">
        <p className="text-lg font-bold leading-tight">
          Asistiendo a la tienda de {datos.tiendaNombre} — Solo lectura
        </p>
        <p className="text-sm text-white/80">Usted no puede cambiar nada, solo mirar.</p>
      </div>

      <main className="flex-1 overflow-y-auto scrollbar-oculto p-4">
        {/* Resumen de hoy */}
        <section className="tarjeta mb-4 p-4">
          <p className="text-lg text-gray-500">Ventas de hoy</p>
          <p className="text-cifra-xl font-extrabold tabular-nums text-verde">{pesos(datos.total)}</p>
          <p className="mt-1 text-base text-gray-600">{datos.numVentas} ventas</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl2 bg-humo p-2">
              <p className="text-sm text-gray-500">Efectivo</p>
              <p className="text-lg font-bold tabular-nums">{pesos(datos.efectivo)}</p>
            </div>
            <div className="rounded-xl2 bg-humo p-2">
              <p className="text-sm text-gray-500">Nequi / QR</p>
              <p className="text-lg font-bold tabular-nums">{pesos(datos.qr)}</p>
            </div>
          </div>
        </section>

        {/* Cartera total */}
        <section className="tarjeta mb-4 p-4">
          <p className="text-lg text-gray-500">Le deben en total (fiados)</p>
          <p className="text-cifra font-extrabold tabular-nums text-marca-700">{pesos(datos.carteraTotal)}</p>
        </section>

        {/* Lista corta de productos */}
        <section className="tarjeta p-4">
          <h2 className="mb-3 text-xl font-bold">Algunos productos</h2>
          {datos.productos.length === 0 ? (
            <p className="text-base text-gray-500">Todavía no hay productos.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {datos.productos.map((p, i) => (
                <li key={i} className="flex items-center justify-between gap-2 border-b border-gray-100 pb-2">
                  <span className="truncate text-lg">{p.nombre}</span>
                  <span className="shrink-0 text-lg font-bold text-verde">{pesos(p.precio)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
