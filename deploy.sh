#!/usr/bin/env bash
# ============================================================
# TiendAPP — Deploy a Google Cloud Run (proyecto nextvoice)
# ------------------------------------------------------------
# Despliega el API (Fastify) y la PWA (nginx) a Cloud Run.
# La PWA hace proxy de /api hacia el API (same-origin, sin contenido mixto).
#
# Uso:
#   bash deploy.sh
#
# Requisitos:
#   - gcloud instalado y autenticado (service account o `gcloud auth login`).
#   - server/.env con PGPASSWORD (NO se versiona; este script lo lee sin imprimirlo).
#   - APIs habilitadas: run, cloudbuild, artifactregistry. Roles en la cuenta:
#       roles/run.admin, roles/cloudbuild.builds.editor,
#       roles/artifactregistry.admin, roles/iam.serviceAccountUser,
#       roles/storage.admin (para el bucket de Cloud Build).
# ============================================================
set -euo pipefail

PROJECT="${GCP_PROJECT:-nextvoice}"
REGION="${REGION:-us-east1}"
API_SERVICE="${API_SERVICE:-tiendapp-api}"
APP_SERVICE="${APP_SERVICE:-tiendapp-app}"

PGHOST="${PGHOST:-34.72.214.159}"
PGPORT="${PGPORT:-5432}"
PGDATABASE="${PGDATABASE:-tiendly}"
PGUSER="${PGUSER:-postgres}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# --- Leer PGPASSWORD desde server/.env SIN imprimirlo ---
if [[ -f server/.env ]]; then
  PGPASSWORD="$(grep -E '^PGPASSWORD=' server/.env | head -n1 | cut -d= -f2- | tr -d '\r')"
fi
PGPASSWORD="${PGPASSWORD:-}"
if [[ -z "$PGPASSWORD" ]]; then
  echo "ADVERTENCIA: PGPASSWORD vacío. El API arrancará en modo degradado (sin BD)."
fi

# --- (Opcional) Activar service account si está disponible ---
SA_KEY="server/secrets/gcp-service-account.json"
if [[ -f "$SA_KEY" ]] && ! gcloud auth list --filter=status:ACTIVE --format='value(account)' | grep -q .; then
  echo ">> Activando service account…"
  gcloud auth activate-service-account --key-file="$SA_KEY"
fi

gcloud config set project "$PROJECT" >/dev/null

echo ">> Habilitando APIs (idempotente)…"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com --quiet || true

echo ">> Desplegando API ($API_SERVICE)…"
gcloud run deploy "$API_SERVICE" \
  --source server \
  --region "$REGION" \
  --allow-unauthenticated \
  --port 8787 \
  --set-env-vars "PGHOST=$PGHOST,PGPORT=$PGPORT,PGDATABASE=$PGDATABASE,PGUSER=$PGUSER,PGSSL=true,PGPASSWORD=$PGPASSWORD" \
  --quiet

API_URL="$(gcloud run services describe "$API_SERVICE" --region "$REGION" --format='value(status.url)')"
API_HOST="${API_URL#https://}"
echo ">> API desplegado en: $API_URL"

echo ">> Desplegando PWA ($APP_SERVICE)…"
gcloud run deploy "$APP_SERVICE" \
  --source app \
  --region "$REGION" \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars "API_URL=$API_URL,API_HOST=$API_HOST" \
  --quiet

APP_URL="$(gcloud run services describe "$APP_SERVICE" --region "$REGION" --format='value(status.url)')"

echo ""
echo "============================================"
echo "  API : $API_URL"
echo "  PWA : $APP_URL"
echo "============================================"
