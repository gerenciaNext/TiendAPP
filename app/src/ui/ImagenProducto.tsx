import { useState } from 'react';
import { imagenDe } from '../lib/imagenes';
import { metaCategoria } from '../lib/categorias';

interface Props {
  nombre?: string;
  categoria?: string | null;
  ean?: string | null;
  foto?: string | null;
  imagen?: string | null;
  size?: number; // lado en px (cuadrado)
  className?: string;
  redondo?: boolean;
}

// Imagen de producto con respaldo elegante: si no hay foto/imagen (o falla
// la carga), muestra el ícono de la categoría sobre un fondo de color. Carga
// perezosa para no gastar RAM en un Galaxy A04. Reutilizable en toda la app.
export function ImagenProducto({
  nombre,
  categoria,
  ean,
  foto,
  imagen,
  size = 56,
  className = '',
  redondo = false,
}: Props) {
  const [falló, setFalló] = useState(false);
  const src = imagenDe({ ean, foto, imagen });
  const meta = metaCategoria(categoria);
  const radio = redondo ? 'rounded-full' : 'rounded-xl2';
  const estilo = { width: size, height: size };

  if (src && !falló) {
    return (
      <img
        src={src}
        alt={nombre ?? 'Producto'}
        loading="lazy"
        decoding="async"
        onError={() => setFalló(true)}
        className={`${radio} bg-white object-contain p-0.5 ring-1 ring-black/5 ${className}`}
        style={estilo}
      />
    );
  }

  // Respaldo elegante (estilo Rappi): ícono de categoría sobre un degradado del
  // color de la categoría. Nunca se ve un ícono de imagen rota; siempre queda
  // una ficha consistente y bonita. Funciona 100% offline (emoji del sistema).
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${meta.color} ${radio} ring-1 ring-black/5 ${className}`}
      style={estilo}
      role="img"
      aria-label={nombre ?? categoria ?? 'Producto'}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/30 via-transparent to-black/15"
      />
      <span className="relative drop-shadow-sm" style={{ fontSize: size * 0.5, lineHeight: 1 }}>
        {meta.icono}
      </span>
    </div>
  );
}
