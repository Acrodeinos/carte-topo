#!/usr/bin/env bash
# Détecte les parties du dépôt modifiées depuis <base> (CI).
# Sortie au format GITHUB_OUTPUT : server=true|false, frontend=true|false.
set -euo pipefail

base="${1:-}"
server=false
frontend=false

if [ -z "$base" ] || ! git cat-file -e "${base}^{commit}" 2>/dev/null; then
  # Première poussée, historique réécrit ou base inconnue : tout vérifier.
  server=true
  frontend=true
else
  while IFS= read -r file; do
    case "$file" in
      .github/* | scripts/ci-changes.sh) server=true; frontend=true ;;
      frontend/*) frontend=true ;;
      backend/* | harvester/* | packages/* | docker/* | compose.yaml | package.json | package-lock.json | \
      .dockerignore | .env.example | scripts/smoke-test.sh) server=true ;;
    esac
  done < <(git diff --name-only "$base" HEAD)
fi

echo "server=$server"
echo "frontend=$frontend"
