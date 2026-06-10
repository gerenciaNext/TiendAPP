# ============================================================
# TiendAPP PWA (Vite) — build estático servido por nginx
# ------------------------------------------------------------
# Etapa 1: compila la PWA. Etapa 2: nginx sirve dist/ y hace proxy de /api
# hacia el API en Cloud Run (definido por la variable de entorno API_URL).
# La PWA usa su valor por defecto "/api" (same-origin), así que NO se hornea
# ninguna URL en build-time: cambiar el API no requiere recompilar.
# ============================================================

# ---- Etapa 1: build ----
FROM node:20-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- Etapa 2: runtime (nginx) ----
FROM nginx:alpine
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

# Cloud Run inyecta PORT. API_URL/API_HOST se sobreescriben en el deploy con la
# URL real del API; los valores por defecto permiten que el contenedor arranque.
ENV PORT=8080
ENV API_URL=https://localhost
ENV API_HOST=localhost
EXPOSE 8080
