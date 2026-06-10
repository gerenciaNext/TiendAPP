# TiendAPP — POS para tenderos de barrio

Punto de venta (POS) como **PWA offline-first** instalable en Android, pensado para tenderos colombianos. Funciona **100% sin internet** para vender, fiar y manejar inventario; sincroniza al servidor cuando hay red. Incluye catálogo nacional precargado, pagos QR (Bre-B/Nequi/Daviplata) y facturación DIAN (DEE) **simulados de forma realista**.

> Programa Nacional de Digitalización del Comercio de Barrio.

## Requisitos
- Node.js 20+ (probado con v22).
- El **celular Android** y el **computador** deben estar en la **misma red WiFi** (o usar el hotspot del celular).

## Estructura
```
TiendAPP-POS/
  app/      # PWA del tendero (React + Vite + TS + Tailwind + vite-plugin-pwa)
  server/   # API Fastify + migraciones SQL + seeds (Postgres con SSL)
  docs/     # GUION-DEMO.md y referencia técnica
```

## Arrancar todo (2 terminales)

### 1) Servidor (API)
```bash
cd server
npm install
npm start
```
Queda en `http://0.0.0.0:8787`. Si el Postgres no responde, **el servidor sigue funcionando en modo degradado** y la PWA igual funciona offline.

Opcional, contra Postgres:
```bash
npm run db:check     # prueba la conexión SSL
npm run migrate      # crea las tablas
npm run seed         # carga el catálogo nacional
npm run seed:demo    # crea la tienda demo "Donde Rosa"
```

### 2) PWA (la app del tendero) — **se sirve por HTTPS**
```bash
cd app
npm install
# (una sola vez, recomendado) descargar imágenes de producto por código de barras
npm run imagenes     # Open Food Facts (ODbL) -> app/public/productos + imagenes.json
npm run dev          # desarrollo, host LAN (0.0.0.0), HTTPS
```
Vite imprime una URL **Network:** tipo `https://192.168.x.x:5173`. Para producción/offline real:
```bash
cd app
npm run build
npm run preview      # sirve el build por HTTPS en https://0.0.0.0:4173
```

> **¿Por qué HTTPS?** La cámara (escáner, OCR del cuaderno/comprobante, foto de producto) y el
> micrófono (dictado es-CO) **solo funcionan en contexto seguro (https)**. Se usa un certificado
> autofirmado (`@vitejs/plugin-basic-ssl`). El API (`:8787`) se consume por un **proxy same-origin
> `/api`**, así que no hay bloqueo de "contenido mixto" y solo se acepta **un** certificado.

## Instalar la PWA en Android (mismo WiFi)
1. Asegúrese de que el celular y el computador están en la **misma red WiFi**.
2. En Chrome del celular abra la **URL LAN HTTPS**: `https://<IP-LAN>:4173` (ej. `https://192.168.1.50:4173`).
3. **La primera vez** Chrome dice "La conexión no es privada" → **"Configuración avanzada" → "Continuar a <IP> (no seguro)"**. Es el certificado autofirmado del demo (normal y seguro en su red).
4. Menú de Chrome (⋮) → **"Agregar a la pantalla de inicio" / "Instalar app"**. Abre en pantalla completa.
5. Al usar cámara/micrófono por primera vez, tocar **Permitir**.
6. **Demo offline:** active modo avión y siga vendiendo/fiando — todo funciona.

> El reconocimiento de voz del navegador requiere internet en Android; si falla en vivo, **todo flujo de voz tiene equivalente táctil**. Como respaldo, el servidor expone Speech-to-Text de Google (`/voz/transcribir`).

## Novedades de esta ronda (UX + funcionalidad)
- **HTTPS en la LAN** para que cámara, micrófono y OCR funcionen en el celular.
- **Imágenes de producto reales** (Open Food Facts, ODbL) cacheadas offline; ícono de categoría como respaldo.
- **Agregar producto fácil**: escanear código (autollena nombre/imagen), tomar foto, dictar el nombre o buscar en el catálogo (mínimo: nombre + precio).
- **OCR del cuaderno y del comprobante** con **cámara en vivo** (Google Vision) y respaldo manual.
- **Dictado por voz (es-CO)** en búsqueda, agregar producto, cliente de fiado, municipio y comando hablado.
- **Municipio con autocompletado offline** (~1.100 municipios del DANE, con departamento).
- **Proveedores**: WhatsApp (`wa.me`, pedido prellenado) y llamar; pedir mercancía obvio.
- **Rediseño visual** "más Rappi" con la marca **azul marino #1A365D + terracota #C05621**.

## Datos de demostración
En la pantalla de bienvenida (onboarding) hay un botón **"Cargar datos de demostración (Donde Rosa)"** que siembra una tienda viva: 30+ productos, 2 semanas de ventas, 8 fiados y 3 proveedores, para que reportes y alertas se vean reales.

## Qué es real y qué es simulado
- **Real:** toda la lógica de POS (ventas, canasta, cambio, inventario transaccional, fiados, cartera, reportes, cierre de caja), la base local Dexie/IndexedDB offline, la cola de sincronización con reintentos, la búsqueda fuzzy, el QR de cobro (se genera un QR real), el CUFE (hash SHA-384 real) y el XML del DEE.
- **Simulado (realista):** la confirmación de pago QR llega por un **"webhook" simulado** (página `/pagar` en el servidor que "paga"); la transmisión del DEE a la DIAN se marca como enviada tras unos segundos (ambiente **sandbox**); la verificación por SMS muestra el código en pantalla para el demo.

## Configuración
- Credenciales de BD en `server/.env` (NO se versiona). La PWA consume el API por el **proxy same-origin `/api`** (Vite lo redirige a `http://localhost:8787`); se puede forzar con `VITE_API_URL`, o cambiar el destino del proxy con `VITE_API_TARGET`.
- Credenciales GCP en `server/secrets/gcp.env` (NO se versiona): habilitan Vision (OCR), Speech-to-Text y Text-to-Speech reales. Sin ellas, cada función cae con elegancia a su respaldo local.

### Variables de entorno y secretos (sin valores reales)
Copie `server/.env.example` a `server/.env` y rellénelo. **Nada de esto se versiona** (ver `.gitignore`).

| Variable | Para qué | ¿Secreto? |
|---|---|---|
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER` | Conexión Postgres | No |
| `PGPASSWORD` | Contraseña de Postgres | **Sí** |
| `PGSSL` | Forzar SSL (`true`/`false`) | No |
| `PORT`, `HOST` | Puerto/host del API (Cloud Run inyecta `PORT`) | No |
| `GOOGLE_APPLICATION_CREDENTIALS` | Ruta al JSON del service account | No (ruta) |
| `GOOGLE_CLOUD_PROJECT_ID`, `GOOGLE_CLOUD_BUCKET_NAME` | Proyecto y bucket GCP | No |
| `ENCRYPTION_KEY` | Cifrado en reposo (RNF-SEG-02) | **Sí** |

Archivos de secretos requeridos en `server/secrets/` (carpeta **gitignored completa**):
- `gcp-service-account.json` — clave privada del service account de GCP.
- `gcp.env` — variables GCP (proyecto, bucket, emails, `ENCRYPTION_KEY`).

> Sin estos archivos el servidor **igual arranca** en modo degradado: la BD y los servicios GCP caen a sus respaldos locales y la PWA funciona 100% offline.

## CI/CD (GitHub Actions)
- **`.github/workflows/ci.yml`** — en cada push/PR a `main`: dos jobs paralelos con caché de npm.
  - `app`: `npm ci && npm run build` (compila la PWA).
  - `server`: `npm ci && npm run typecheck` (`tsc --noEmit`).
- **`.github/workflows/deploy.yml`** — despliegue manual (`workflow_dispatch`) a Cloud Run con `google-github-actions/auth` + `setup-gcloud`. Requiere dos *GitHub Actions secrets*:
  - `GCP_SA_KEY` — contenido del JSON del service account.
  - `PGPASSWORD` — contraseña de Postgres.

  Agréguelos en **Settings → Secrets and variables → Actions**. (El workflow **no** contiene ninguna clave.)

## Docker
- **`server/Dockerfile`** (`node:20-slim`) — `npm ci` + `npm start` (`tsx src/index.ts`), expone `8787`. No se compila a JS porque el server corre con `tsx` (imports con extensión `.ts`).
- **`app/Dockerfile`** — multi-etapa: build de Vite → `nginx:alpine` sirve `dist/`. nginx hace **proxy de `/api`** hacia el API (variable `API_URL`), así la PWA mantiene su diseño same-origin sin contenido mixto.

## Deploy a Google Cloud Run (proyecto `nextvoice`)
Script listo: **`deploy.sh`** (lee `PGPASSWORD` de `server/.env` sin imprimirlo).
```bash
gcloud auth activate-service-account --key-file=server/secrets/gcp-service-account.json
gcloud config set project nextvoice
bash deploy.sh
```
Despliega el **API** (`tiendapp-api`) y la **PWA** (`tiendapp-app`) en `us-east1`. La PWA queda apuntando automáticamente al API desplegado vía el proxy `/api` de nginx.

> **APIs/roles necesarios:** `run.googleapis.com`, `cloudbuild.googleapis.com`, `artifactregistry.googleapis.com`; roles `run.admin`, `cloudbuild.builds.editor`, `artifactregistry.admin`, `iam.serviceAccountUser`, `storage.admin`. Si faltan, el deploy reporta el error exacto y `deploy.sh` queda listo para reintentar.

Ver `docs/GUION-DEMO.md` para el guion de 10 minutos y el checklist pre-demo.
