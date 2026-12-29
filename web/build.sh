#!/usr/bin/env bash
# Une la web de 4Haus (web/site) con la app 4haus Studio en una sola publicación.
# web/app-version dice qué versión de la app se publica: un commit, o "main" para la más reciente.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
REF="$(tr -d '[:space:]' < web/app-version)"
rm -rf dist
if [ "$REF" = "main" ]; then
  npx vite build
else
  git cat-file -e "$REF^{commit}" 2>/dev/null || git fetch --depth 1 origin "$REF"
  TMP="$(mktemp -d)"
  git archive "$REF" | tar -x -C "$TMP"
  (cd "$TMP" && npm ci --include=dev --no-audit --no-fund && npx vite build)
  cp -r "$TMP/dist" dist
fi
mv dist/index.html dist/app.html   # la app abre en /app y en sus otras rutas
cp -r web/site/. dist/             # la web nueva ocupa la portada
test -f dist/index.html && test -f dist/app.html && test -f dist/plan/index.html
