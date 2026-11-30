# Backend (API Hono)

> **Maj :** 2026-11-30 · Protocole de synchronisation : [fonctionnalites/synchronisation.md](./fonctionnalites/synchronisation.md)

## 1. Structure (`backend/src/`)

| Fichier | Rôle |
| :--- | :--- |
| `index.ts` | Migrations au démarrage, serveur, arrêt propre |
| `app.ts` | `createApp(deps)` : middlewares et routes, dépendances injectables pour les tests |
| `routes/` | `health`, `locations`, `harvest`, `markers` (+ `markers-schemas`) |
| `db/` | Client, migrations, dépôts `locations-repo` et `markers-repo` |
| `lib/` | `errors` (`ApiError`), `env`, `queue`, `marker-conflicts` (règles pures) |

## 2. Points d'accès

| Méthode et route | Entrées | Réponse |
| :--- | :--- | :--- |
| `GET /` | — | Métadonnées |
| `GET /health` | — | `200 ok` / `503 degraded` (base, Redis) |
| `GET /api/locations` | `q?`, `source?`, `lat`+`lng`+`radiusKm?`, `limit` ≤ 200, `offset` | `{ items, total, limit, offset }` |
| `GET /api/locations/:source/:externalId` | — | `{ item, freshness, cache }` ou `404` |
| `POST /api/harvest/:adapter` | `{ externalId, parentId? }` | `202 { queue, jobId }` |
| `GET /api/markers` | `bbox?`, `since?`, `after?`, `limit` ≤ 1000 | `{ items, serverTime, next? }` |
| `PUT /api/markers/:id` | `{ legend, kind, latitude, longitude, altitude?, description?, updatedAt, known? }` | `{ item }` ou `409` |
| `DELETE /api/markers/:id` | `at?`, `known?` (dates séparées par des virgules) | `{ id, deleted, item }` ou `409` |

Erreurs : `{ "error": { "code", "message", "details"? } }`. Un `409 CONFLICT` porte la version serveur dans `details.item`.

## 3. Base

| Table | Contenu | Index |
| :--- | :--- | :--- |
| `external_api_cache` | Réponses brutes des sources (`cache_key` unique, `expires_at`) | source |
| `locations` | Entités collectées, uniques par `(source, external_id)` | GIST `geom` |
| `markers` | Repères de l'utilisateur ; suppression logique `deleted_at` ; `synced_at` = heure serveur | GIST, `(synced_at, id)` |

| Migration | Apport |
| :--- | :--- |
| `0001_initial` | PostGIS, cache, entités |
| `0002_markers` | Repères |
| `0003_marker_metadata` | `altitude`, `description` |
| `0004_marker_sync` | `synced_at` et son index |

Appliquées au démarrage sous verrou consultatif, dans l'ordre, et notées dans `schema_migrations`.
Toute évolution : schéma partagé **et** nouvelle migration. Spatial : `ST_MakePoint(longitude, latitude)`.

## 4. Tests

`npm test -w backend` : validation des routes, pagination, conflits (`marker-conflicts`), CORS, santé.
La persistance réelle est vérifiée par `scripts/smoke-test.sh` (CI).
