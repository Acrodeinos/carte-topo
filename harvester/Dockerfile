# Contexte de build : la racine du dépôt (workspaces npm).
FROM docker.io/node:22-alpine

WORKDIR /app

# Manifestes d'abord : la couche d'installation est réutilisée tant qu'ils ne changent pas.
COPY package.json package-lock.json ./
COPY packages/shared-db/package.json packages/shared-db/
COPY backend/package.json backend/
COPY harvester/package.json harvester/
COPY docker ./docker
RUN npm ci --workspace harvester --workspace @carte-topo/shared-db --no-audit --no-fund  && sh /app/docker/deps-hash.sh > node_modules/.deps-hash

# Schéma partagé puis code du service.
COPY packages/shared-db packages/shared-db
COPY harvester harvester
RUN npm run build --workspace @carte-topo/shared-db

EXPOSE 3001
WORKDIR /app/harvester
CMD ["npm", "run", "dev"]
