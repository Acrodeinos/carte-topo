# 00 — Sommaire & Routage IA (The Universal Stack / `realstack`)

> **Chapitre 0** | **Point d'entrée unique** | **Maj :** 2026-11-29
> **Thèse :** Plateforme full-TypeScript, AI-Native, file-based, spatiale par défaut (Web SPA + Android + iOS). Assemble/normalise des données externes sans jamais inventer de donnée centrale.

## 1. Routage de lecture (charger UNIQUEMENT les chapitres utiles)

| Ch. | Fichier | Contenu | Lire quand |
| :-: | :--- | :--- | :--- |
| 0 | [00_sommaire.md](./00_sommaire.md) | Index, carte repo, commandes, matrice `[IMPL]`/`[SPEC]` | Toujours en premier |
| 1 | [01_architecture_infra.md](./01_architecture_infra.md) | Stack + versions, invariants, Compose/Podman, `start.sh`, `.env`, EAS | Infra, Docker/Podman, env, déploiement |
| 2 | [02_regles_ia_pieges.md](./02_regles_ia_pieges.md) | Règles de code obligatoires (≤100L, sécurité) + 23 anti-patterns | Avant toute écriture/refactor de code |
| 3 | [03_backend_db_modele.md](./03_backend_db_modele.md) | API Hono, Drizzle/PostGIS, migrations `[IMPL]` + EAV/États/Auth `[SPEC]` | Backend, SQL, schéma, endpoints |
| 4 | [04_api_cache_harvester.md](./04_api_cache_harvester.md) | Souveraineté, Cache/SWR/ETag/Bloom, Harvester BullMQ/Zod, adaptateurs | API externes, queues Redis, ingestion |
| 5 | [05_frontend_spa_offline.md](./05_frontend_spa_offline.md) | Expo Router, composants `[IMPL]` + SPA ancrée/ScrollSpy, Zero CLS, Offline/SEO `[SPEC]` | Frontend, écrans, navigation, hors-ligne |
| 6 | [06_charte_ux_ui.md](./06_charte_ux_ui.md) | Jakob/Hick/Fitts, tokens `theme.ts`, verre empilé (≤3 cartes), tags/micro-labels, AA/senior | Tout composant/style UI |
| 7 | [07_avancement_tests.md](./07_avancement_tests.md) | État réel, commandes de tests, validations, pièges ops, roadmap | Planification, QA, fin de session |
| 8 | [08_protocoles_templates.md](./08_protocoles_templates.md) | Protocole "Copier et Faire Mieux" + Template Feature Doc + cycle sync | Audit concurrentiel, nouvelle doc |

**Veille externe (non-vérité) :** [`stack-tech-docs/`](./stack-tech-docs/README.md) (`drizzle`, `expo`, `hono`, `podman`, `react-native`). ⚠️ `stack-tech-docs/harvester-docs/` concerne SUSE Harvester HCI, **pas** notre worker `harvester/`.

## 2. Arborescence réelle (`realstack/`)

```text
realstack/
├── start.sh                    # Point d'entrée unique (aucune option), trap cleanup
├── compose.yaml                # Services: backend, harvester, redis, database (PostGIS)
├── .env.example                # Modèle de configuration racine
├── scripts/                    # ensure-dependencies.sh, prepare-environment.sh
├── backend/                    # API Hono + Drizzle ORM + migrations SQL
│   ├── src/{index,app}.ts      # Serveur, DI AppDeps, secureHeaders, CORS
│   ├── src/db/                 # schema.ts (SOURCE UNIQUE), client.ts, migrate.ts, migrations/, locations-repo.ts
│   ├── src/routes/             # health.ts, locations.ts, harvest.ts
│   ├── src/lib/                # env.ts, errors.ts (ApiError), queue.ts (BullMQ)
│   └── tests/api.test.ts       # Suite node:test (tsx)
├── harvester/                  # Worker asynchrone BullMQ + Zod (ACL)
│   ├── shared-db -> ../backend/src/db  # Lien local; monté :ro,z en Compose
│   ├── src/index.ts            # Amorçage workers, sonde :3001/health, arrêt propre
│   ├── src/core/               # base-adapter.ts, queue-manager.ts, http-client.ts
│   ├── src/db/                 # client.ts, schema.ts (ré-export shared-db)
│   ├── src/adapters/           # example.adapter.ts, example-photo.adapter.ts
│   └── tests/harvester.test.ts # Suite node:test (tsx)
├── frontend/                   # Expo 57 / RN 0.86 / Expo Router (Web SPA, Android, iOS)
│   ├── src/app/                # _layout.tsx, index.tsx, explore.tsx
│   ├── src/components/         # glass-surface, async-section, location-card, harvest-bubble, app-tabs...
│   ├── src/constants/theme.ts  # Tokens Colors (light/dark), Spacing, Radius
│   ├── src/hooks/              # use-locations.ts, use-theme.ts, use-color-scheme*.ts
│   └── src/lib/                # config.ts (10.0.2.2 Android), api.ts (ClientApiError)
├── database/                   # Doc sauvegarde/restauration (volumes dans ./data/postgres & ./data/redis)
└── docs/                       # Chapitres 00..08 + stack-tech-docs/
```

## 3. Commandes essentielles

```bash
./start.sh                                      # Tout auto (deps, .env, Compose, Expo w/a/i); Ctrl-C = compose down
.\start.ps1   (ou double-clic start.cmd)        # Équivalent Windows (winget, Podman/WSL2 ou Docker Desktop)
bash -n start.sh scripts/*.sh                   # Syntaxe scripts
(cd backend && npm run typecheck && npm test)   # Checks & tests backend
(cd harvester && npm run typecheck && npm test) # Checks & tests harvester
(cd frontend && npm run typecheck && npm run lint) # Checks frontend
```

## 4. Matrice d'état (`[IMPL]` vs `[SPEC]`)

| Domaine | `[IMPL]` Présent dans le code | `[SPEC]` Spécifié, à implémenter |
| :--- | :--- | :--- |
| **Infra** | `start.sh`, `scripts/*`, `compose.yaml` (Podman/Docker, `:z`, healthchecks) | Vérif rootless `/etc/subuid`, CI bootstrap |
| **Backend/DB** | Hono, Drizzle, `0001_initial.sql` (`external_api_cache`, `locations` + GIST), `/health`, `/api/locations*`, `POST /api/harvest/:adapter` | EAV polymorphique, machine à états, arbres récursifs, Auth frictionless, rate-limit API |
| **Harvester** | `BaseAdapter`, BullMQ rate-limit + 429 freeze, `fetchJson`, Zod, `example*` | Adaptateurs réels (SIRENE, SNCF, OSM), ETag/304, Bloom, `entity_relations` |
| **Frontend** | Expo Router (`index` Carte, `layers` Calques, `settings` Réglages, `status`, `explore`), MapLibre IGN, `lib/geo` (MGRS/UTM/L93), repères + file offline (`state/`), thème Clouds | Packs de tuiles hors ligne, Export (PDF/GPX/KMZ), `entity/[type]/[slug]`, SEO/sitemap |
| **Backend (repères)** | `markers` (`0002`), `GET/PUT/DELETE /api/markers` idempotents | Propriétaire des repères (auth frictionless) |

## 5. Règle de synchronisation fin de session

Mettre à jour dans la même session : le chapitre concerné (`01`–`06`), [`07_avancement_tests.md`](./07_avancement_tests.md) et, si piège résolu, [`02_regles_ia_pieges.md`](./02_regles_ia_pieges.md).
