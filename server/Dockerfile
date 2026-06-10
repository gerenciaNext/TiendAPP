# ============================================================
# TiendAPP API (Fastify) — imagen de producción
# ------------------------------------------------------------
# El servidor se ejecuta con `tsx` directamente sobre TypeScript:
# tsconfig usa allowImportingTsExtensions + noEmit, y los imports llevan
# extensión .ts, por lo que NO se compila a JS. Ejecutamos `tsx src/index.ts`.
# ============================================================
FROM node:20-slim

ENV NODE_ENV=production
WORKDIR /app

# Instalar dependencias primero (mejor cache). Se incluyen devDeps porque
# `tsx` y `typescript` viven en devDependencies y son necesarios en runtime.
COPY package.json package-lock.json ./
RUN npm ci

# Código fuente del API.
COPY . .

# Cloud Run inyecta la variable PORT; por defecto 8787 en local.
ENV PORT=8787
EXPOSE 8787

CMD ["npm", "start"]
