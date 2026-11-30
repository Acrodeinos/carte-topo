#!/bin/sh
# Empreinte des manifestes npm : change dès qu'une dépendance change.
cd /app
cat package.json package-lock.json packages/shared-db/package.json \
  backend/package.json harvester/package.json | sha256sum | cut -d' ' -f1
