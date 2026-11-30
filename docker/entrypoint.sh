#!/bin/sh
# ==============================================================================
# Démarrage en développement d'un workspace (backend ou harvester).
# Usage : entrypoint.sh <workspace> <commande...>
# L'image contient déjà node_modules ; le volume nommé peut toutefois être vide
# ou obsolète (package.json modifié). On ne réinstalle que dans ces cas.
# ==============================================================================
set -eu

workspace="$1"
shift
cd /app

marker="node_modules/.deps-hash"
app_hash="$(sh /app/docker/deps-hash.sh)"

if [ ! -x node_modules/.bin/tsx ] || [ "$(cat "$marker" 2>/dev/null || true)" != "$app_hash" ]; then
  echo "📦 Dépendances ${workspace} manquantes ou obsolètes : installation…"
  npm ci --workspace "$workspace" --workspace @carte-topo/shared-db --no-audit --no-fund
  printf '%s\n' "$app_hash" > "$marker"
else
  echo "✅ Dépendances ${workspace} à jour."
fi

cd "/app/${workspace}"
exec "$@"
