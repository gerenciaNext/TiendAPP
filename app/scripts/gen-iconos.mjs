// ============================================================
// gen-iconos.mjs — Genera los PNG de marca de TiendAPP a partir del mismo
// diseño que favicon.svg (bolsa de compra amarilla sobre azul institucional).
// Sin dependencias pesadas: rasteriza con supersampling 4x y codifica con pngjs.
//   node scripts/gen-iconos.mjs
// Produce en public/: tiendapp-icon.png (512), tiendapp-icon-192.png (192),
// tiendapp-splash.png (768).
// ============================================================
import { PNG } from 'pngjs';
import { mkdirSync, createWriteStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(__dirname, '..', 'public');
mkdirSync(PUBLIC, { recursive: true });

const AZUL = [15, 86, 166, 255]; // #0f56a6
const AMARILLO = [253, 224, 71, 255]; // #fde047
const BLANCO = [255, 255, 255, 255];
const TRANSP = [0, 0, 0, 0];

// --- Tests geométricos en el espacio 64x64 del SVG original ---
function enRectRedondeado(px, py, x0, y0, x1, y1, r) {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const hw = (x1 - x0) / 2;
  const hh = (y1 - y0) / 2;
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  const fuera = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const dentro = Math.min(Math.max(qx, qy), 0);
  return fuera + dentro <= r;
}
function enCirculo(px, py, cx, cy, r) {
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}
function enPoligono(px, py, pts) {
  let dentro = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    const cruza = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (cruza) dentro = !dentro;
  }
  return dentro;
}

const TRAPECIO = [
  [16, 24],
  [48, 24],
  [44, 46],
  [20, 46],
];

// Devuelve el color (RGBA) del logo en coordenadas 64x64, o transparente.
// `fondoLleno` = true para el splash (sin esquinas redondeadas, a sangre).
function colorEn(u, v, fondoLleno) {
  const enFondo = fondoLleno || enRectRedondeado(u, v, 0, 0, 64, 64, 14);
  if (!enFondo) return TRANSP;
  if (enCirculo(u, v, 24, 52, 3.5) || enCirculo(u, v, 40, 52, 3.5)) return BLANCO;
  if (enRectRedondeado(u, v, 14, 20, 50, 26, 3)) return BLANCO;
  if (enPoligono(u, v, TRAPECIO)) return AMARILLO;
  return AZUL;
}

// Renderiza un PNG cuadrado de lado `size`, con el logo a `escala` (0..1) del
// lienzo y supersampling `ss` para antialiasing. `splash` rellena el fondo.
function render(size, { escala = 1, splash = false } = {}) {
  const ss = 4;
  const n = size * ss;
  const png = new PNG({ width: size, height: size });
  // Margen para centrar el logo cuando escala < 1.
  const logo = 64; // espacio SVG
  const destLado = logo / escala; // lienzo virtual mayor → logo más pequeño
  const offset = (destLado - logo) / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      let fondoR = 0, fondoG = 0, fondoB = 0, fondoA = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const fx = (x + (sx + 0.5) / ss) / size; // 0..1
          const fy = (y + (sy + 0.5) / ss) / size;
          // Mapear a espacio del logo (con margen para splash).
          const u = fx * destLado - offset;
          const v = fy * destLado - offset;
          let c;
          if (splash) {
            // Splash: fondo azul a sangre + logo centrado.
            const dentroLogo = u >= 0 && u <= 64 && v >= 0 && v <= 64;
            c = dentroLogo ? colorEn(u, v, false) : TRANSP;
            if (c[3] === 0) c = AZUL; // todo lo demás, azul institucional
          } else {
            c = colorEn(u, v, false);
          }
          r += c[0] * c[3];
          g += c[1] * c[3];
          b += c[2] * c[3];
          a += c[3];
        }
      }
      const tot = ss * ss;
      const idx = (y * size + x) << 2;
      if (a === 0) {
        png.data[idx] = 0; png.data[idx + 1] = 0; png.data[idx + 2] = 0; png.data[idx + 3] = 0;
      } else {
        png.data[idx] = Math.round(r / a);
        png.data[idx + 1] = Math.round(g / a);
        png.data[idx + 2] = Math.round(b / a);
        png.data[idx + 3] = Math.round(a / tot);
      }
    }
  }
  return png;
}

function guardar(png, nombre) {
  return new Promise((res, rej) => {
    const out = createWriteStream(join(PUBLIC, nombre));
    png.pack().pipe(out).on('finish', () => { console.log('✅', nombre); res(); }).on('error', rej);
  });
}

await guardar(render(512), 'tiendapp-icon.png');
await guardar(render(192), 'tiendapp-icon-192.png');
await guardar(render(768, { escala: 0.62, splash: true }), 'tiendapp-splash.png');
console.log('Listo: PNG de marca generados en public/.');
