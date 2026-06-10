// ============================================================
// enriquecer-imagenes.mjs
// ------------------------------------------------------------
// Enriquece el catálogo (~210 productos) con imágenes reales, maximizando la
// cobertura desde varias fuentes GRATUITAS y legales, en orden de prioridad:
//
//   1. Curada  — URLs estables verificadas a mano (líneas de marca puntuales).
//   2. Open Food Facts (OFF) por EAN-13 exacto            — open data, ODbL.
//   3. Open Food Facts por búsqueda nombre+marca validada — open data, ODbL.
//   4. Wikipedia (pageimages) por LÍNEA de producto       — CC, atribuido.
//
// Todo se DESCARGA y CACHEA en app/public/productos/ (miniaturas pequeñas
// ~200–256px) para que funcione OFFLINE en la PWA. Nunca hotlinkeamos en
// runtime: guardamos copias locales. La procedencia/atribución de cada imagen
// queda registrada en app/src/data/imagenes-creditos.json y se publica un
// resumen legible en app/public/productos/CREDITS.md.
//
// El mapa app/src/data/imagenes.json asocia: "<ean>" -> "/productos/<archivo>".
// Los productos sin foto quedan SIN entrada => la UI muestra el ícono de
// categoría (respaldo elegante, ver ui/ImagenProducto.tsx).
//
// Resiliente: salta 404/errores, rate-limit cortés, reanudable (no rebaja lo
// ya descargado) e idempotente. NUNCA borra imágenes ni el mapa previos.
//
// Uso:  node scripts/enriquecer-imagenes.mjs        (o: npm run imagenes)
// ============================================================
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP = join(__dirname, '..');
const catalogoPath = join(APP, 'src', 'data', 'catalogo.json');
const mapaPath = join(APP, 'src', 'data', 'imagenes.json');
const creditosPath = join(APP, 'src', 'data', 'imagenes-creditos.json');
const outDir = join(APP, 'public', 'productos');
const creditsMdPath = join(outDir, 'CREDITS.md');

const UA = 'TiendAPP/1.0 (POS tiendas de barrio Colombia; contacto: demo@tiendapp.co)';
const PAUSA_MS = 130; // rate-limit cortés con OFF
const PAUSA_WIKI_MS = 220; // rate-limit cortés con Wikimedia/Wikipedia
const TIMEOUT_MS = 12000;
const MIN_BYTES = 800; // por debajo => miniatura vacía / placeholder

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function leerJson(p, def) {
  try {
    return JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return def;
  }
}

async function fetchTimeout(url, opts = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal, headers: { 'User-Agent': UA, ...(opts.headers ?? {}) } });
  } finally {
    clearTimeout(t);
  }
}

function normaliza(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function slug(s) {
  return normaliza(s).replace(/ /g, '-').slice(0, 48);
}

function extDeContentType(ct) {
  const t = String(ct ?? '').toLowerCase();
  if (t.includes('png')) return 'png';
  if (t.includes('webp')) return 'webp';
  if (t.includes('gif')) return 'gif';
  if (t.includes('jpeg') || t.includes('jpg')) return 'jpg';
  return null;
}

// Descarga `urlImg` a la carpeta de salida usando `base` (sin extensión) como
// nombre; deduce la extensión por content-type. Devuelve la ruta pública
// "/productos/<archivo>" o null si falla / es demasiado pequeña.
async function descargarComo(urlImg, base) {
  let r;
  try {
    r = await fetchTimeout(urlImg);
  } catch {
    return null;
  }
  if (!r.ok) return null;
  const ext = extDeContentType(r.headers.get('content-type')) ?? 'jpg';
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < MIN_BYTES) return null;
  const archivo = `${base}.${ext}`;
  writeFileSync(join(outDir, archivo), buf);
  return `/productos/${archivo}`;
}

// ---------------------------------------------------------------------------
// Fuente 2/3: Open Food Facts
// ---------------------------------------------------------------------------
async function urlOffPorEan(ean) {
  const url = `https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=image_front_small_url,image_small_url,image_front_url`;
  const j = await getJsonResiliente(url);
  if (!j || j.status !== 1 || !j.product) return null;
  return j.product.image_front_small_url || j.product.image_small_url || j.product.image_front_url || null;
}

const PALABRAS_VACIAS = new Set(['de', 'la', 'el', 'x', 'ml', 'gr', 'g', 'kg', 'lt', 'l', 'personal', 'bolsa', 'botella', 'lata', 'paquete', 'caja', 'sobre', 'unidad', 'paca', 'tajado', 'grande', 'pequeno', 'mediano']);

// GET resiliente que EXIGE JSON: OFF responde a veces una página HTML (429/
// Cloudflare) cuando lo throttleas en lote; en ese caso esperamos y reintentamos
// con backoff en vez de reventar el parseo. Devuelve el objeto JSON o null.
async function getJsonResiliente(url, intentos = 3) {
  for (let i = 0; i < intentos; i++) {
    let r;
    try {
      r = await fetchTimeout(url);
    } catch {
      await sleep(1500 * (i + 1));
      continue;
    }
    if (r.status === 503 || r.status === 429) {
      await sleep(2500 * (i + 1));
      continue;
    }
    if (!r.ok) return null;
    const ct = (r.headers.get('content-type') ?? '').toLowerCase();
    if (!ct.includes('json')) {
      await sleep(2500 * (i + 1)); // throttle: nos sirvió HTML, esperar
      continue;
    }
    try {
      return await r.json();
    } catch {
      await sleep(1500 * (i + 1));
    }
  }
  return null;
}

// Búsqueda por nombre+marca en OFF, VALIDANDO que el resultado comparta marca
// o una palabra significativa con nuestro producto (evita fotos equivocadas).
// Preferimos productos de Colombia cuando hay empate de marca.
async function urlOffPorNombre(nombre, marca) {
  const termino = `${marca ?? ''} ${nombre}`.trim();
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(termino)}&json=1&page_size=8&fields=code,product_name,brands,countries_tags,image_front_small_url`;
  const j = await getJsonResiliente(url);
  if (!j) return null;
  const productos = j.products ?? [];

  const marcaNorm = normaliza(marca);
  const marcaTok = marcaNorm ? marcaNorm.split(' ')[0] : '';
  const tokensNombre = normaliza(nombre)
    .split(' ')
    .filter((w) => w.length >= 4 && !PALABRAS_VACIAS.has(w));

  let respaldo = null;
  for (const p of productos) {
    if (!p.image_front_small_url) continue;
    const cand = normaliza(`${p.brands} ${p.product_name}`);
    const coincideMarca = marcaTok && marcaTok.length >= 3 && cand.includes(marcaTok);
    const coincideNombre = tokensNombre.some((t) => cand.includes(t));
    if (!coincideMarca && !coincideNombre) continue;
    const esColombia = Array.isArray(p.countries_tags) && p.countries_tags.includes('en:colombia');
    // Una coincidencia de marca + país Colombia es la mejor; la tomamos ya.
    if (coincideMarca && esColombia) return p.image_front_small_url;
    if (!respaldo) respaldo = p.image_front_small_url;
  }
  return respaldo;
}

// ---------------------------------------------------------------------------
// Fuente 4: Wikipedia (pageimages) por LÍNEA de producto.
// Mapeamos patrones del nombre normalizado -> título de artículo (es y luego
// en). Devuelve el logo/imagen principal del artículo (256px). Es legal (CC) y
// se atribuye. Cacheamos por título para no rebajar el mismo logo N veces.
// El patrón se evalúa sobre `normaliza(nombre)`; el primero que coincide gana,
// así que van de lo más específico a lo más general.
// ---------------------------------------------------------------------------
const LINEAS_WIKI = [
  { pat: 'coca cola', titulo: 'Coca-Cola', etiqueta: 'Coca-Cola' },
  { pat: 'sprite', titulo: 'Sprite (bebida)', etiqueta: 'Sprite' },
  { pat: 'fanta', titulo: 'Fanta', etiqueta: 'Fanta' },
  { pat: 'quatro', titulo: 'Quatro (bebida)', etiqueta: 'Quatro' },
  { pat: 'colombiana', titulo: 'Colombiana (gaseosa)', etiqueta: 'Colombiana' },
  { pat: 'kola roman', titulo: 'Kola Román', etiqueta: 'Kola Román' },
  { pat: 'pepsi', titulo: 'Pepsi', etiqueta: 'Pepsi' },
  { pat: '7up', titulo: '7 Up', etiqueta: '7 Up' },
  { pat: 'big cola', titulo: 'Big Cola', etiqueta: 'Big Cola' },
  { pat: 'postobon', titulo: 'Postobón', etiqueta: 'Postobón' },
  { pat: 'pony malta', titulo: 'Pony Malta', etiqueta: 'Pony Malta' },
  { pat: 'red bull', titulo: 'Red Bull', etiqueta: 'Red Bull' },
  { pat: 'gatorade', titulo: 'Gatorade', etiqueta: 'Gatorade' },
  { pat: 'vive100', titulo: 'Vive 100', etiqueta: 'Vive 100' },
  { pat: 'agua cristal', titulo: 'Cristal (agua)', etiqueta: 'Agua Cristal' },
  { pat: 'tampico', titulo: 'Tampico (bebida)', etiqueta: 'Tampico' },
  { pat: 'fuze tea', titulo: 'Fuze Tea', etiqueta: 'Fuze Tea' },
  { pat: 'aguila light', titulo: 'Cerveza Águila', etiqueta: 'Cerveza Águila' },
  { pat: 'aguila', titulo: 'Cerveza Águila', etiqueta: 'Cerveza Águila' },
  { pat: 'club colombia', titulo: 'Club Colombia (cerveza)', etiqueta: 'Club Colombia' },
  { pat: 'poker', titulo: 'Póker (cerveza)', etiqueta: 'Cerveza Póker' },
  { pat: 'pilsen', titulo: 'Pilsen (cerveza)', etiqueta: 'Pilsen' },
  { pat: 'costena', titulo: 'Costeña (cerveza)', etiqueta: 'Cerveza Costeña' },
  { pat: 'refajo', titulo: 'Refajo', etiqueta: 'Refajo' },
  { pat: 'aguardiente antioqueno', titulo: 'Aguardiente Antioqueño', etiqueta: 'Aguardiente Antioqueño' },
  { pat: 'aguardiente nectar', titulo: 'Néctar (aguardiente)', etiqueta: 'Aguardiente Néctar' },
  { pat: 'ron medellin', titulo: 'Ron Medellín', etiqueta: 'Ron Medellín' },
  { pat: 'alpina', titulo: 'Alpina Productos Alimenticios', etiqueta: 'Alpina' },
  { pat: 'colanta', titulo: 'Colanta', etiqueta: 'Colanta' },
  { pat: 'alqueria', titulo: 'Alquería', etiqueta: 'Alquería' },
  { pat: 'bon yurt', titulo: 'Bon Yurt', etiqueta: 'Bon Yurt' },
  { pat: 'chocorramo', titulo: 'Chocorramo', etiqueta: 'Chocorramo' },
  { pat: 'gansito', titulo: 'Gansito', etiqueta: 'Gansito' },
  { pat: 'ponque ramo', titulo: 'Productos Ramo', etiqueta: 'Ramo' },
  { pat: 'bimbo', titulo: 'Grupo Bimbo', etiqueta: 'Bimbo' },
  { pat: 'saltin noel', titulo: 'Galletas Noel', etiqueta: 'Noel' },
  { pat: 'ducales', titulo: 'Galletas Noel', etiqueta: 'Noel' },
  { pat: 'festival', titulo: 'Galletas Noel', etiqueta: 'Noel' },
  { pat: 'oreo', titulo: 'Oreo', etiqueta: 'Oreo' },
  { pat: 'bon bon bum', titulo: 'Bon Bon Bum', etiqueta: 'Bon Bon Bum' },
  { pat: 'chocolatina jet', titulo: 'Chocolatina Jet', etiqueta: 'Jet' },
  { pat: 'jet ', titulo: 'Chocolatina Jet', etiqueta: 'Jet' },
  { pat: 'nucita', titulo: 'Nucita', etiqueta: 'Nucita' },
  { pat: 'frunas', titulo: 'Frunas', etiqueta: 'Frunas' },
  { pat: 'supercoco', titulo: 'Super Coco', etiqueta: 'Supercoco' },
  { pat: 'trolli', titulo: 'Trolli', etiqueta: 'Trolli' },
  { pat: 'margarita', titulo: 'Margarita (papas fritas)', etiqueta: 'Margarita' },
  { pat: 'detodito', titulo: 'De Todito', etiqueta: 'De Todito' },
  { pat: 'doritos', titulo: 'Doritos', etiqueta: 'Doritos' },
  { pat: 'tostacos', titulo: 'Tostacos', etiqueta: 'Tostacos' },
  { pat: 'chokis', titulo: 'Chokis', etiqueta: 'Chokis' },
  { pat: 'diana', titulo: 'Arroz Diana', etiqueta: 'Arroz Diana' },
  { pat: 'incauca', titulo: 'Incauca', etiqueta: 'Incauca' },
  { pat: 'harina p a n', titulo: 'Harina P.A.N.', etiqueta: 'Harina P.A.N.' },
  { pat: 'rothmans', titulo: 'Rothmans', etiqueta: 'Rothmans' },
  { pat: 'speed stick', titulo: 'Speed Stick', etiqueta: 'Speed Stick' },
  { pat: 'avena quaker', titulo: 'Quaker Oats Company', etiqueta: 'Quaker' },
  { pat: 'milo', titulo: 'Milo (bebida)', etiqueta: 'Milo' },
  { pat: 'sello rojo', titulo: 'Café Sello Rojo', etiqueta: 'Sello Rojo' },
  { pat: 'aguila roja', titulo: 'Café Águila Roja', etiqueta: 'Águila Roja' },
  { pat: 'colcafe', titulo: 'Colcafé', etiqueta: 'Colcafé' },
  { pat: 'chocolate corona', titulo: 'Chocolate Corona', etiqueta: 'Chocolate Corona' },
  { pat: 'atun van camps', titulo: 'Van Camps', etiqueta: 'Van Camps' },
  { pat: 'salchicha zenu', titulo: 'Zenú', etiqueta: 'Zenú' },
  { pat: 'fruco', titulo: 'Fruco', etiqueta: 'Fruco' },
  { pat: 'maggi', titulo: 'Maggi', etiqueta: 'Maggi' },
  { pat: 'knorr', titulo: 'Knorr', etiqueta: 'Knorr' },
  { pat: 'familia', titulo: 'Productos Familia', etiqueta: 'Familia' },
  { pat: 'colgate', titulo: 'Colgate', etiqueta: 'Colgate' },
  { pat: 'palmolive', titulo: 'Palmolive', etiqueta: 'Palmolive' },
  { pat: 'protex', titulo: 'Protex', etiqueta: 'Protex' },
  { pat: 'head', titulo: 'Head & Shoulders', etiqueta: 'Head & Shoulders' },
  { pat: 'sedal', titulo: 'Sedal', etiqueta: 'Sedal' },
  { pat: 'rexona', titulo: 'Rexona', etiqueta: 'Rexona' },
  { pat: 'gillette', titulo: 'Gillette', etiqueta: 'Gillette' },
  { pat: 'huggies', titulo: 'Huggies', etiqueta: 'Huggies' },
  { pat: 'marlboro', titulo: 'Marlboro', etiqueta: 'Marlboro' },
  { pat: 'lucky strike', titulo: 'Lucky Strike', etiqueta: 'Lucky Strike' },
  { pat: 'ariel', titulo: 'Ariel (detergente)', etiqueta: 'Ariel' },
];

// Cache en memoria: titulo wiki -> ruta pública local (o '' si ya falló).
const cacheWiki = new Map();

async function thumbWiki(titulo, lang) {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=thumbnail&pithumbsize=256&redirects=1&titles=${encodeURIComponent(titulo)}`;
  let r;
  try {
    r = await fetchTimeout(url);
  } catch {
    return null;
  }
  if (!r.ok) return null;
  const j = await r.json();
  const pages = j?.query?.pages ?? {};
  for (const k of Object.keys(pages)) {
    const src = pages[k]?.thumbnail?.source;
    if (src) return src;
  }
  return null;
}

// Devuelve { ruta, etiqueta, titulo } de la línea Wikipedia para `nombre`, o null.
async function imagenLineaWiki(nombreNorm) {
  const linea = LINEAS_WIKI.find((l) => nombreNorm.includes(l.pat));
  if (!linea) return null;

  if (cacheWiki.has(linea.titulo)) {
    const ruta = cacheWiki.get(linea.titulo);
    return ruta ? { ruta, etiqueta: linea.etiqueta, titulo: linea.titulo } : null;
  }

  let urlImg = await thumbWiki(linea.titulo, 'es');
  await sleep(PAUSA_WIKI_MS);
  if (!urlImg) {
    urlImg = await thumbWiki(linea.titulo, 'en');
    await sleep(PAUSA_WIKI_MS);
  }
  if (!urlImg) {
    cacheWiki.set(linea.titulo, '');
    return null;
  }
  const ruta = await descargarComo(urlImg, `wiki-${slug(linea.titulo)}`);
  cacheWiki.set(linea.titulo, ruta ?? '');
  return ruta ? { ruta, etiqueta: linea.etiqueta, titulo: linea.titulo } : null;
}

// ---------------------------------------------------------------------------
// Fuente 3.5: Wikimedia Commons — archivos VERIFICADOS a mano para líneas/
// marcas colombianas que Wikipedia no expone como pageimage. Se sirven por
// Special:FilePath (rasteriza SVG a PNG a 256px). Cada archivo fue comprobado
// (200 + imagen). Se atribuye a Wikimedia Commons y a los autores del archivo.
// Coincide por patrón en el nombre normalizado O por marca exacta. Cacheado
// por archivo para no rebajar el mismo logo N veces.
// ---------------------------------------------------------------------------
const COMMONS_CURADAS = [
  { pat: 'tampico', marca: 'Tampico', file: 'Tampico Beverages logo.svg', etiqueta: 'Tampico' },
  { marca: 'Sedal', file: 'Sedal Shampoo.jpg', etiqueta: 'Sedal' },
  { pat: 'poker', file: 'CervezaPoker 1995.svg', etiqueta: 'Cerveza Póker' },
  { pat: 'club colombia', file: 'Bottle of Club Colombia with Commemorative Glasses.jpg', etiqueta: 'Club Colombia' },
  { marca: 'L&M', file: 'L&m cigarettes logo.png', etiqueta: 'L&M' },
  { marca: 'Van Camps', file: 'Logo atun van camps.png', etiqueta: 'Van Camps' },
  { pat: 'aguardiente nectar', file: 'Logo Aguardiente Nectar.jpg', etiqueta: 'Aguardiente Néctar' },
  { marca: 'Yupi', file: 'Yupi logo.svg', etiqueta: 'Yupi' },
];

const cacheCommons = new Map();

async function imagenCommonsCurada(c, nombreNorm) {
  const m = COMMONS_CURADAS.find((x) => (x.pat && nombreNorm.includes(x.pat)) || (x.marca && c.marca === x.marca));
  if (!m) return null;
  if (cacheCommons.has(m.file)) {
    const ruta = cacheCommons.get(m.file);
    return ruta ? { ruta, etiqueta: m.etiqueta, file: m.file } : null;
  }
  const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(m.file)}?width=256`;
  const ruta = await descargarComo(url, `commons-${slug(m.file.replace(/\.[a-z0-9]+$/i, ''))}`);
  await sleep(PAUSA_WIKI_MS);
  cacheCommons.set(m.file, ruta ?? '');
  return ruta ? { ruta, etiqueta: m.etiqueta, file: m.file } : null;
}

// ---------------------------------------------------------------------------
// Fuente 1: Curada — overrides explícitos por id de producto. Vacío por ahora;
// se puede llenar con URLs estables verificadas a mano (Wikimedia Commons,
// sitios de marca con permiso, etc.). { id: { url, etiqueta, licencia } }.
// ---------------------------------------------------------------------------
const CURADAS = {
  // 'COCA-15L': { url: 'https://upload.wikimedia.org/...', etiqueta: 'Coca-Cola', licencia: 'Wikimedia Commons' },
};

// ---------------------------------------------------------------------------
// Detecta el archivo ya descargado para un EAN (cualquier extensión).
// ---------------------------------------------------------------------------
function archivoExistentePorEan(ean) {
  for (const ext of ['jpg', 'png', 'webp', 'gif', 'jpeg']) {
    const f = `${ean}.${ext}`;
    const abs = join(outDir, f);
    if (existsSync(abs) && statSync(abs).size > MIN_BYTES) return `/productos/${f}`;
  }
  return null;
}

function rutaApuntaAArchivo(ruta) {
  if (!ruta) return false;
  const abs = join(APP, 'public', ruta.replace(/^\//, ''));
  return existsSync(abs) && statSync(abs).size > MIN_BYTES;
}

async function main() {
  const soloFaltantes = process.argv.includes('--solo-faltantes');
  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  const catalogo = leerJson(catalogoPath, []);
  const mapa = leerJson(mapaPath, {});
  const creditos = leerJson(creditosPath, {});

  const conEan = catalogo.filter((c) => c.ean && /^\d{8,14}$/.test(String(c.ean)));
  console.log(`Catálogo: ${catalogo.length} productos, ${conEan.length} con EAN. Mapa previo: ${Object.keys(mapa).length}.`);

  const contadores = { curada: 0, off_ean: 0, off_nombre: 0, commons: 0, wiki: 0, yaTenia: 0, sin: 0 };

  for (let i = 0; i < conEan.length; i++) {
    const c = conEan[i];
    const ean = String(c.ean);
    const nombreNorm = normaliza(c.nombre);

    // Reanudable: si ya hay archivo cacheado para este EAN, consérvalo.
    const yaArchivo = archivoExistentePorEan(ean);
    if (yaArchivo && (rutaApuntaAArchivo(mapa[ean]) || yaArchivo)) {
      if (mapa[ean] !== yaArchivo && !rutaApuntaAArchivo(mapa[ean])) mapa[ean] = yaArchivo;
      else if (!mapa[ean]) mapa[ean] = yaArchivo;
      if (!creditos[ean]) {
        creditos[ean] = { fuente: 'Open Food Facts', licencia: 'ODbL', nombre: c.nombre };
      }
      contadores.yaTenia++;
      continue;
    }
    if (mapa[ean] && rutaApuntaAArchivo(mapa[ean])) {
      contadores.yaTenia++;
      continue;
    }
    if (soloFaltantes && mapa[ean]) {
      contadores.yaTenia++;
      continue;
    }

    let ruta = null;
    let credito = null;

    try {
      // 1) Curada (override manual por id).
      const cur = CURADAS[c.id];
      if (cur) {
        ruta = await descargarComo(cur.url, `${ean}`);
        if (ruta) {
          credito = { fuente: cur.etiqueta ?? 'Curada', licencia: cur.licencia ?? 'Ver fuente', url: cur.url, nombre: c.nombre };
          contadores.curada++;
        }
      }

      // Los genéricos de barrio (sin marca real) van directo al respaldo de
      // categoría: no tiene sentido buscarlos en fuentes de marca.
      const esGenerico = c.es_barrio || !c.marca;

      // 2) OFF por EAN exacto.
      if (!ruta && !esGenerico) {
        const u = await urlOffPorEan(ean);
        await sleep(PAUSA_MS);
        if (u) {
          ruta = await descargarComo(u, `${ean}`);
          if (ruta) {
            credito = { fuente: 'Open Food Facts', licencia: 'ODbL', url: u, nombre: c.nombre };
            contadores.off_ean++;
          }
        }
      }

      // 3) OFF por búsqueda nombre+marca validada.
      if (!ruta && !esGenerico) {
        await sleep(3000); // throttle fuerte: OFF limita la búsqueda (~10/min)
        const u = await urlOffPorNombre(c.nombre, c.marca);
        if (u) {
          ruta = await descargarComo(u, `${ean}`);
          if (ruta) {
            credito = { fuente: 'Open Food Facts', licencia: 'ODbL', url: u, nombre: c.nombre };
            contadores.off_nombre++;
          }
        }
      }

      // 3.5) Wikimedia Commons curado (archivos verificados por línea/marca).
      if (!ruta && !esGenerico) {
        const wc = await imagenCommonsCurada(c, nombreNorm);
        if (wc) {
          ruta = wc.ruta;
          credito = {
            fuente: 'Wikimedia Commons',
            licencia: 'CC / ver archivo',
            url: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(wc.file)}`,
            etiqueta: wc.etiqueta,
            nombre: c.nombre,
          };
          contadores.commons++;
        }
      }

      // 4) Wikipedia (pageimages) por línea de producto.
      if (!ruta && !esGenerico) {
        const w = await imagenLineaWiki(nombreNorm);
        if (w) {
          ruta = w.ruta; // compartida entre productos de la misma línea
          credito = {
            fuente: 'Wikipedia',
            licencia: 'CC (ver artículo)',
            url: `https://es.wikipedia.org/wiki/${encodeURIComponent(w.titulo)}`,
            etiqueta: w.etiqueta,
            nombre: c.nombre,
          };
          contadores.wiki++;
        }
      }

      if (ruta) {
        mapa[ean] = ruta;
        creditos[ean] = credito;
        console.log(`  ✓ ${ean}  ${c.nombre}  [${credito.fuente}]`);
      } else {
        contadores.sin++;
      }
    } catch (e) {
      contadores.sin++;
    }

    // Guardado incremental para no perder progreso.
    if (i % 15 === 0) {
      writeFileSync(mapaPath, JSON.stringify(mapa, null, 0));
      writeFileSync(creditosPath, JSON.stringify(creditos, null, 0));
    }
    await sleep(PAUSA_MS);
  }

  // Ordenar mapas por clave para diffs estables.
  const ordenado = {};
  for (const k of Object.keys(mapa).sort()) ordenado[k] = mapa[k];
  writeFileSync(mapaPath, JSON.stringify(ordenado, null, 0));

  const credOrden = {};
  for (const k of Object.keys(creditos).sort()) credOrden[k] = creditos[k];
  writeFileSync(creditosPath, JSON.stringify(credOrden, null, 0));

  escribirCredits(catalogo, ordenado, credOrden, contadores);

  console.log('\n— Resumen de fuentes —');
  console.log(`  Curada:           ${contadores.curada}`);
  console.log(`  OFF por EAN:      ${contadores.off_ean}`);
  console.log(`  OFF por nombre:   ${contadores.off_nombre}`);
  console.log(`  Wikimedia Commons:${contadores.commons}`);
  console.log(`  Wikipedia:        ${contadores.wiki}`);
  console.log(`  Ya estaban:       ${contadores.yaTenia}`);
  console.log(`  Sin imagen (→ícono categoría): ${contadores.sin}`);
  const total = Object.keys(ordenado).length;
  console.log(`\nTotal con imagen: ${total}/${conEan.length}  (${Math.round((total / conEan.length) * 100)}%).`);
  console.log(`Créditos → ${creditsMdPath}`);
}

// Publica un CREDITS.md legible agrupado por fuente con la atribución legal.
function escribirCredits(catalogo, mapa, creditos, contadores) {
  const total = Object.keys(mapa).length;
  const conEan = catalogo.filter((c) => c.ean && /^\d{8,14}$/.test(String(c.ean))).length;
  const porFuente = {};
  for (const ean of Object.keys(creditos)) {
    const f = creditos[ean]?.fuente ?? 'Desconocida';
    (porFuente[f] ??= []).push({ ean, ...creditos[ean] });
  }

  let md = '';
  md += '# Créditos y atribución de imágenes — TiendAPP\n\n';
  md += 'Las imágenes de producto se obtienen de fuentes **gratuitas y de uso legal**, se\n';
  md += 'descargan y se **cachean localmente** en `app/public/productos/` para que la PWA\n';
  md += 'funcione **offline**. No se hotlinkean imágenes remotas en tiempo de ejecución.\n\n';
  md += `**Cobertura:** ${total} de ${conEan} productos con imagen real `;
  md += `(${Math.round((total / conEan) * 100)}%). El resto usa el ícono de su categoría.\n\n`;
  md += 'Regenerar: `npm run imagenes` (en `app/`). Es idempotente y reanudable.\n\n';
  md += '## Licencias\n\n';
  md += '- **Open Food Facts** — datos e imágenes bajo **Open Database License (ODbL)**.\n';
  md += '  Atribución: «Imágenes de productos © Open Food Facts, contributors (ODbL)».\n';
  md += '  Fuente: https://world.openfoodfacts.org\n';
  md += '- **Wikipedia / Wikimedia Commons** — logos e imágenes bajo licencias **Creative\n';
  md += '  Commons** (o dominio público / uso de logo, según el archivo). Atribución a\n';
  md += '  Wikipedia y a los autores en la página de cada artículo enlazado abajo.\n\n';
  md += '## Detalle por fuente\n';
  for (const f of Object.keys(porFuente).sort()) {
    const items = porFuente[f].sort((a, b) => (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es'));
    md += `\n### ${f} (${items.length})\n\n`;
    for (const it of items) {
      const ref = it.url ? ` — ${it.url}` : '';
      md += `- **${it.nombre ?? it.ean}** (${it.ean})${ref}\n`;
    }
  }
  md += '\n---\n_Generado por `scripts/enriquecer-imagenes.mjs`._\n';
  writeFileSync(creditsMdPath, md, 'utf8');
}

main().catch((e) => {
  console.error('Error general:', e?.message ?? e);
  process.exit(1);
});
