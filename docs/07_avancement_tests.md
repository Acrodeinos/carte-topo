# 07 — État d'Avancement, Tests & Roadmap

> **Chapitre 7** | **Statut :** Vivant (à mettre à jour en fin de session) | **Maj :** 2026-11-27
> **Env. de référence :** Fedora 44 (Ultramarine) — Podman 5.8+, podman-compose 1.6+, Node 22+

## 1. Étapes achevées `[IMPL]`

- **Infra & Bootstrap :** `./start.sh` sans option, `scripts/ensure-dependencies.sh` (auto-install + 5 niveaux d'élévation), `scripts/prepare-environment.sh` (`.env`, `AUTH_SECRET`, `frontend/.env` public filtré, `npm ci` idempotent), `compose.yaml` (Podman/Docker, SELinux `:z`, volumes nommés `node_modules`, montages sélectifs `harvester` + `/app/shared-db:ro,z`, healthchecks sur les 4 services, `trap` cleanup).
- **Base & ORM :** PostgreSQL 16 + PostGIS 3.4, Redis 7 AOF (`./data/redis`), Drizzle ORM (`backend/src/db/schema.ts`), `migrate.ts` avec verrou consultatif, `0001_initial.sql` (`external_api_cache`, `locations` + GIST). Prisma supprimé.
- **Backend Hono :** `createApp()` avec DI, `secureHeaders()`, CORS (`CORS_ORIGINS`), `ApiError`/`ZodError`, `/`, `/health` (DB+Redis réels), `/api/locations` (texte/source/rayon PostGIS, `limit <= 200`), `/api/locations/:source/:externalId` (fraîcheur cache), `POST /api/harvest/:adapter` (`202 Accepted`).
- **Harvester :** `BaseAdapter`, BullMQ queues `harvest-<name>`, `jobId` SHA1 60 s, 5 retries exponentiels, `fetchJson` (timeout, UA rotatif, 429 `Retry-After` → gel file sans brûler de tentative), `ZodError` → `UnrecoverableError`, adaptateurs démo `example` + `example-photos` (off par défaut), `/health` `:3001`, arrêt propre.
- **Frontend Expo :** Expo 57 / RN 0.86 / Expo Router (`index`, `explore`), thème bleu nuageux (`theme.ts`), `GlassSurface`, `AsyncSection`, `LocationCard`, `HarvestBubble`, `useStackOverview`, `resolveApiBaseUrl` (`10.0.2.2` Android), `ClientApiError`, ESLint Expo.
- **Lancement Windows :** `start.ps1` + `start.cmd`, `scripts/ensure-dependencies.ps1` (winget, machine Podman), `scripts/prepare-environment.ps1`, `.gitattributes` (LF pour `*.sh`). Vérifié : analyse syntaxique PowerShell + lecture `.env` ; non testé de bout en bout (Node et moteur Compose absents sur le poste de dev).
- **Carte Topo (frontend + backend) :** onglets Carte / Calques / Réglages, cartes IGN MapLibre (natif + Web), MGRS/UTM/L93, repères légendés local-first + `/api/markers` (migration `0002`). Vérifié (Windows 11, Node 26.13) : backend `typecheck` + `npm test` (12/12 dont 5 repères), frontend `typecheck` + `expo lint` (0 erreur), `expo export --platform web` (7 routes statiques, `maplibre-gl` en chunk séparé), calculs de coordonnées (Colmar, Brest, Lambert 93 au cm) et file hors ligne. **Non vérifié :** rendu sur iPhone/Android (build de dev MapLibre requise), chaîne réelle API ↔ PostGIS (moteur Compose absent).
- **Interface au white paper (`docs/ATAK2026/WHITEPAPER-UI.md`) :** app Expo passée en charte olive/ambre (tokens, polices Barlow/Plex Mono, icônes SVG au trait, composants `components/ui/`, barre d'onglets Web en bas 92 pt, positions y 58 / 196 / B 112 / B 116, curseur d'opacité) ; navigation choisie par l'utilisateur conservée (Carte · Calques · Réglages + pin). App SwiftUI : plus de `Color(hex:)` ni `.system(size:)` dans `Screens/`, halo et couleurs ponctuelles dans `Theme` (mode nuit inclus), positions y 58 / 196. Vérifié : Expo typecheck + lint, rendu Web 375 × 812 ; SwiftUI non compilé (pas de Mac).
- **Dépôt :** `github.com/Acrodeinos/carte-topo`, branche `main` (l'ancienne web app de la racine reste dans l'historique, commit `03a7d5b`). Le lien `harvester/shared-db` est versionné en symlink (mode 120000) même si OneDrive le matérialise en fichier sous Windows.
- **Documentation :** refactorisée en chapitres numérotés `docs/00..08` économes en tokens et synchronisés avec le code réel.

## 2. Suites de tests & Commandes de validation

| Suite | Commande | Couverture actuelle |
| :--- | :--- | :--- |
| Scripts Bash | `bash -n start.sh scripts/*.sh` | Syntaxe + contrainte < 100 lignes |
| Backend | `cd backend && npm run typecheck && npm test` | `tests/markers.test.ts` (bbox, clamp 1000, validation PUT, date future plafonnée, DELETE logique, CORS PUT/DELETE), `parsePort`, `CORS_ORIGINS`, `REDIS_URL`, `queueName`/`jobId`, `/health` 200/503, `/api/locations` clamp ≤ 200 + paire lat/lng + 404, `POST /api/harvest/:adapter` 202/400, CORS |
| Harvester | `cd harvester && npm run typecheck && npm test` | `queueName`/`jobId`, `parseRetryAfter`, `fetchJson` (retries 408/503, fail-fast 404/429/bad JSON/abort/protocole), `requireBaseUrl`, `RawPlaceSchema`, `redisConnection` |
| Frontend | `cd frontend && npm run typecheck && npm run lint` | Typage TS + lint Expo |
| Infra | `podman-compose -f compose.yaml config` | Validité Compose |

## 3. Chantiers prioritaires (`[SPEC]` → `[IMPL]`)

1. **Adaptateurs réels :** implémenter SIRENE, Open Data SNCF ou OSM Overpass ; garder `HARVESTER_ENABLE_EXAMPLE=0`.
2. **Hydratation enfants & optimisations API :** `entity_relations`, `provider_sync_state`, ETag/`304`, indicateurs `complete`/`partial`/`stale`.
3. **Authentification frictionless :** PIN / Magic Links, Argon2/Bcrypt, cookies `HttpOnly` + IP, rate-limiting API.
4. **Frontend SPA complet & Offline :** groupe `(tabs)`, `entity/[type]/[slug]`, cache persistant `AsyncStorage`, file de mutations hors-ligne, SEO (OG, JSON-LD, `/api/sitemap.xml`).
5. **Tests bout-en-bout & UX :** intégration réelle API → Redis → Harvester → PostGIS, vérif rootless `/etc/subuid`, tests rendu/a11y à 200 % de zoom.

## 4. Points d'attention opérationnels

- **iOS sous Linux :** simulateur macOS requis → utiliser `eas build --platform ios`.
- **SELinux :** toujours ajouter `:z` (ou `:ro,z`) sur tout nouveau bind mount.
- **Podman rootless :** `data/postgres` et `data/redis` appartiennent à l'UID mappé → manipuler avec `podman unshare`, jamais `sudo chown`.
- **Schéma partagé :** modifier uniquement `backend/src/db/schema.ts` + migration SQL (harvester monte `:ro,z`).
