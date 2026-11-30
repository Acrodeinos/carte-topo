# 01 — Architecture, Stack Technique & Infrastructure

> **Chapitre 1** | **Statut :** `[IMPL]` Référence | **Maj :** 2026-11-27
> **Dépend de :** [00_sommaire.md](./00_sommaire.md)

## 1. Stack technologique réelle (versions `package.json` / `compose.yaml`)

| Couche | Technologie & version | Rôle | Dossier / Service |
| :--- | :--- | :--- | :--- |
| **Frontend** | Expo `~57`, React `19.2`, RN `0.86`, Expo Router `~57`, RN Web `0.21` | Web SPA/SSR, Android, iOS (1 codebase) | `frontend/` |
| **Backend API** | Hono `^4.13`, `@hono/node-server`, Zod `^4.6`, TS `^7.0` | API typée, lecture locale, push jobs | `backend/` (`:3000`) |
| **ORM / SQL** | Drizzle ORM `^0.45`, `postgres` (postgres.js `^4.0`) | Schéma unique partagé, migrations SQL | `backend/src/db/` |
| **Harvester** | Node 20+, BullMQ `^5.81`, Zod `^4.6`, Drizzle | Ingestion async, rate-limit, ACL, upsert | `harvester/` (`:3001`) |
| **Broker / Queues** | Redis `7-alpine` (`appendonly yes`) | Files par source, débits, déduplication | service `redis` (`:6379`) |
| **Base / Spatial** | PostgreSQL `16` + PostGIS `3.4` (`postgis/postgis:16-3.4`) | Données métier, cache brut, WGS 84 (4326) | service `database` (`:5432`) |
| **Orchestration** | Podman 5+ rootless (Fedora 44) / Docker Compose | Conteneurs portables, SELinux `:z` | `compose.yaml`, `start.sh` |

## 2. Invariants d'architecture

1. **Souveraineté des données :** zéro donnée centrale créée localement ; uniquement assemblage/normalisation de sources externes identifiées par `(source, external_id)`. Création locale autorisée uniquement pour les données secondaires (comptes, discussions, messages, préférences, paniers).
2. **Local-First :** PostgreSQL local = source de vérité primaire ; le réseau ne sert qu'à compléter ou rafraîchir.
3. **Asynchrone par défaut :** aucun appel externe synchrone dans une requête Hono ; l'API sert le cache ou retourne `202 Accepted` après push Redis.
4. **Idempotence :** toute écriture passe par `INSERT ... ON CONFLICT DO UPDATE` ; tout job rejoué = zéro doublon.
5. **Dégradation gracieuse :** si une API externe tombe, servir le cache local + état explicite, jamais d'écran blanc.
6. **Portabilité autonome :** un seul dossier autonome, `./start.sh` sans option, aucune dépendance globale manuelle.

## 3. Flux système global

```mermaid
flowchart LR
  UI[Expo Web/iOS/Android] --> API[Backend Hono :3000]
  API -->|lecture locale| DB[(PostgreSQL 16 + PostGIS)]
  API -->|202 + jobId SHA1| Redis[(Redis 7 AOF)]
  Redis -->|rate-limit par source| Worker[Harvester :3001]
  Worker -->|fetchJson + Zod ACL| Ext[API Externes]
  Worker -->|tx: cache brut + upsert WGS84| DB
  Worker -->|jobs enfants| Redis
```

## 4. Bootstrap & Lancement (`./start.sh`)

- **Règle stricte :** `./start.sh` refuse tout argument (`$# -eq 0`).
- **Séquence :**
  1. `scripts/ensure-dependencies.sh` : vérifie `curl`, moteur Compose (`podman-compose` / `podman compose` / `docker compose` / `docker-compose`), Node ≥ 20, `npm`/`npx`. Installe les manquants via `dnf` (`nodejs`/`nodejs22`/`nodejs20`), `apt-get`, `pacman` ou `zypper`.
     - Élévation de privilèges testée dans l'ordre : `root` → `sudo -n` → `sudo` interactif (si TTY) → `pkexec` (si GUI) → `doas`.
  2. `scripts/prepare-environment.sh` : copie `.env.example` → `.env` (ou génère un `.env` minimal, `chmod 600`), reconstruit `DATABASE_URL` si vide, génère `AUTH_SECRET` aléatoire si vide/valeur d'exemple, crée `data/postgres` et `data/redis`, génère `frontend/.env` filtré (`EXPO_PUBLIC_*` et `PORT` uniquement), lance `npm ci` frontend si `node_modules` manque ou `package*.json` a changé.
  3. Détection Compose : `COMPOSE_CMD` → `podman-compose` → `podman compose` → `docker compose` → `docker-compose`. Vérifie `podman info`.
  4. `compose up --build -d` → attend `GET 127.0.0.1:$API_PORT/health` (`"status":"ok"`, 2 s, max `API_HEALTH_TIMEOUT=300` s) + vérifie que `harvester` n'est pas `exited/dead/created` (sinon affiche `ps` + 40 lignes de logs de tous les services).
  5. Lance `npx expo start -c --port $PORT` au premier plan (`w` Web, `a` Android, `i` iOS macOS).
  6. **Arrêt propre :** `trap cleanup EXIT INT TERM HUP` → `timeout 30s compose down` (libère `3000/5432/6379/3001/8081`).

### Windows (`start.ps1` / `start.cmd`) `[IMPL]`
- **Lancement :** double-clic sur `start.cmd` ou `.\start.ps1` (PowerShell 5.1+, aucune option). Même séquence que `start.sh`.
- **`scripts/ensure-dependencies.ps1` :** installe via `winget` les manquants : `OpenJS.NodeJS.LTS`, `RedHat.Podman` (si ni Podman ni Docker), `Docker.DockerCompose` (fournisseur de `podman compose`) ; crée/démarre la machine Podman (WSL2) ; Docker Desktop doit être lancé s'il est le moteur choisi.
- **`scripts/prepare-environment.ps1` :** `.env` (développe `${VAR}`), `AUTH_SECRET` aléatoire (RNG .NET), ACL `icacls` (équivalent `chmod 600`), `data/*`, `frontend/.env` filtré, `npm ci` si besoin.
- **Arrêt :** bloc `finally` (exécuté sur Ctrl-C) → `compose down` borné à 30 s.
- **Encodage :** `.ps1` en UTF-8 **avec BOM** (sinon accents/emoji cassés sous PowerShell 5.1) ; `.gitattributes` force `*.sh` en LF (les `docker-entrypoint.sh` tournent dans les conteneurs Linux et restent en shell).

## 5. Règles Compose, SELinux & Podman Rootless

- **Images qualifiées :** préfixe `docker.io/...` pour éviter les invites de registre Podman.
- **SELinux :** tout bind mount utilise `:z` (ou `:ro,z` en lecture seule).
- **Protection `node_modules` :** volumes nommés `backend_node_modules` et `harvester_node_modules` montés sur `/app/node_modules` + `docker-entrypoint.sh` avec hash `.deps-hash` (évite que le bind du code masque les binaires `tsx` de l'image).
- **Montage sélectif `harvester` :** ne JAMAIS monter `./harvester:/app:z` (casserait le symlink local `shared-db -> ../backend/src/db` sous `crun`). `compose.yaml` monte sélectivement `src`, `package*.json`, `tsconfig.json`, `docker-entrypoint.sh` + `./backend/src/db:/app/shared-db:ro,z`.
- **Healthchecks :** `database` (`pg_isready`), `redis` (`redis-cli ping`), `backend` (`GET /health`), `harvester` (`GET /health`).
- **Podman rootless (persistance `./data/postgres` et `./data/redis`) :** fichiers détenus par l'UID mappé du conteneur → utiliser `podman unshare`, **jamais** `sudo chown` :
  ```bash
  podman unshare ls -l data/postgres
  podman unshare rm -rf data/postgres      # reset destructif (après compose down)
  podman-compose exec -T database pg_dump -U postgres -d universal_db -Fc > backup.dump
  podman-compose exec -T database pg_restore -U postgres -d universal_db --clean --if-exists < backup.dump
  ```

## 6. Variables d'environnement (`.env`)

| Variable | Portée | Rôle | Défaut |
| :--- | :--- | :--- | :--- |
| `API_PORT` | Backend / start.sh | Port HTTP Hono | `3000` |
| `NODE_ENV` | Backend / Harvester | Environnement Node | `development` |
| `CORS_ORIGINS` | Backend | Origines autorisées (CSV ou `*`) | `http://localhost:8081` |
| `AUTH_SECRET` | Backend | Secret session (auto-généré si vide) | aléatoire 64 hex |
| `POSTGRES_USER` / `PASSWORD` / `DB` | DB | Identifiants PostgreSQL | `postgres` / `postgres_password` / `universal_db` |
| `DB_PORT` / `DATABASE_URL` | DB / Backend / Harvester | Port & URI PostgreSQL interne | `5432` / `postgres://...@database:5432/...` |
| `REDIS_PORT` / `REDIS_URL` | Redis / Backend / Harvester | Port & URI Redis | `6379` / `redis://redis:6379` |
| `HARVESTER_PORT` | Harvester | Port sonde `/health` | `3001` |
| `HARVESTER_DB_POOL` | Harvester | Taille pool `postgres.js` | `5` |
| `HARVESTER_ENABLE_EXAMPLE` | Harvester | Active adaptateurs démo (`1`/`0`) | `0` |
| `HARVESTER_EXAMPLE_URL` | Harvester | Base URL API de démo | vide |
| `API_HEALTH_TIMEOUT` | `start.sh` | Timeout attente `/health` (s) | `300` |
| `COMPOSE_CMD` | `start.sh` | Force le binaire Compose | auto-détecté |
| `PORT` | **Public** (`frontend/.env`) | Port Metro / Expo | `8081` |
| `EXPO_PUBLIC_API_URL` | **Public** (`frontend/.env`) | URL API (Android mappe `localhost` → `10.0.2.2`) | `http://localhost:3000` |

> **Sécurité :** seules `EXPO_PUBLIC_*` et `PORT` passent dans `frontend/.env`. Jamais de secret serveur dans `EXPO_PUBLIC_*`.

## 7. Build mobile (EAS & Bare)

- **Cloud (recommandé, requis pour iOS sous Linux) :**
  - Android APK preview : `eas build --platform android --profile preview`
  - Android AAB Play Store : `eas build --platform android --profile production`
  - iOS simulateur / App Store : `eas build --platform ios --profile preview-simulator` | `--profile production`
- **Local (Bare) :** `npx expo prebuild --clean` puis `cd android && ./gradlew assembleRelease` (ou `bundleRelease`).
