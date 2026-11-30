# 03 — Backend Hono, Drizzle/PostGIS & Modèle de Données

> **Chapitre 3** | **Statut :** Socle `[IMPL]` + Modèle cible `[SPEC]` | **Maj :** 2026-11-27
> **Voir aussi :** [04_api_cache_harvester.md](./04_api_cache_harvester.md) (ingestion) · [02_regles_ia_pieges.md](./02_regles_ia_pieges.md) (pièges #2–#7)

## 1. Architecture Backend Hono `[IMPL]`

- **Point d'entrée (`backend/src/index.ts`) :** applique `runMigrations()` au boot, démarre `@hono/node-server` sur `API_PORT` (3000), gère `SIGINT`/`SIGTERM` (ferme HTTP → queues BullMQ → pool SQL, guardrail 10 s).
- **Fabrique testable (`backend/src/app.ts`) :** `createApp(deps?: AppDeps)` injecte `health`, `locations`, `harvest`, `corsOrigins`.
  - Middlewares globaux : `secureHeaders()`, `cors()` (méthodes `GET, POST, OPTIONS`, headers `Content-Type, Authorization`).
- **Erreurs (`backend/src/lib/errors.ts`) :** `ApiError(status, code, message, details?)`. Format JSON uniforme :
  `{ "error": { "code": "...", "message": "...", "details"?: ... } }`
  Mapping auto : `ApiError` → `status`, `ZodError` → `400 VALIDATION_ERROR`, `HTTPException` → `status`, inconnu → `500 INTERNAL_ERROR`, route absente → `404 NOT_FOUND`.

### Endpoints exposés `[IMPL]`

| Méthode | Route | Entrées (Zod) | Réponse |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | — | `200` métadonnées service + routes principales |
| `GET` | `/health` | — | `200 ok` / `503 degraded` avec checks réels `{ database, redis }` |
| `GET` | `/api/locations` | `q?` (1–120), `source?` (1–64), `lat?` (-90..90) + `lng?` (-180..180) (ensemble requis), `radiusKm` (0.1..500, déf. 25), `limit` (1..200 clampé, déf. 50), `offset` (0..10000) | `200 { items, total, limit, offset }` (tri distance si géo, sinon `updatedAt DESC`) |
| `GET` | `/api/locations/:source/:externalId` | `source` (1–64), `externalId` (1–256) | `200 { item, freshness: 'fresh'\|'stale'\|'unknown', cache }` ou `404 LOCATION_NOT_FOUND` |
| `POST` | `/api/harvest/:adapter` | param `^[a-z0-9][a-z0-9-]{0,63}$`, JSON `{ externalId, parentId? }` | `202 { status: 'accepted', queue, jobId, payload }` (push Redis/BullMQ) |
| `GET` | `/api/markers` | `bbox?` (`ouest,sud,est,nord` WGS 84), `since?` (date ISO : inclut les suppressions), `limit` (1..1000 clampé, déf. 200) | `200 { items, serverTime }` |
| `PUT` | `/api/markers/:id` | `id` UUID (généré par l'appareil), JSON `{ legend 1–120, kind 'point'\|'rdv'\|'obs'\|'danger', latitude, longitude, updatedAt }` | `200 { item }` — upsert idempotent, la date la plus récente gagne (date future plafonnée à +5 min) |
| `DELETE` | `/api/markers/:id` | `at?` (date ISO) | `200 { id, deleted }` — suppression logique (`deleted_at`), idempotente |

## 2. Base de Données, Migrations & PostGIS `[IMPL]`

- **Migrations (`backend/src/db/migrate.ts`) :** lit `backend/src/db/migrations/*.sql` triés, pose `pg_advisory_xact_lock(74829101)`, trace dans `schema_migrations(id, applied_at)`, exécute en transaction unique (idempotent & multi-instance safe).
- **Schéma partagé (`backend/src/db/schema.ts`, `0001_initial.sql`) :** extension `postgis` + 2 tables :

| Table | Colonnes clés | Index / Contraintes |
| :--- | :--- | :--- |
| `external_api_cache` | `id` (uuid PK), `source`, `cache_key`, `payload` (`jsonb`), `etag`, `status` (`'success'`), `fetched_at`, `expires_at` | `UNIQUE(cache_key)`, `INDEX(source)` |
| `locations` | `id` (uuid PK), `source`, `external_id`, `title`, `description`, `latitude`, `longitude`, `geom` (`geometry(Point, 4326)`), `updated_at` | `UNIQUE(source, external_id)`, `GIST(geom)` |
| `markers` (`0002_markers.sql`) | `id` (uuid PK, fourni par l'appareil), `legend`, `kind`, `latitude`, `longitude`, `geom`, `created_at`, `updated_at`, `deleted_at` | `CHECK` légende/type/bornes, `GIST(geom)`, `INDEX(updated_at)` — **donnée secondaire** (création locale autorisée) |

- **Requêtes spatiales (`backend/src/db/locations-repo.ts`) :**
  - Point WGS 84 : `ST_SetSRID(ST_MakePoint(lng, lat), 4326)` (**ordre `longitude, latitude`** !).
  - Filtre rayon (mètres) : `ST_DWithin(locations.geom::geography, ref::geography, radiusKm * 1000)`.
  - Distance : `ROUND(ST_DistanceSphere(locations.geom, ref))::double precision`.

## 3. Modèle de Données Cible `[SPEC]`

### Enveloppe canonique d'entité centrale
Toute entité externe exposée à l'UI suit cette enveloppe :
`{ id, source, external_id, type, label, summary, normalized, relations, metadata: { source, lang, fetchedAt, license }, completeness: 'complete' | 'partial' | 'stale', updated_at }`

### Données secondaires (création locale autorisée)
- **Objets :** comptes utilisateurs, discussions, messages, préférences/annotations, paniers.
- **Règles :** référencent les entités centrales par ID sans jamais les dupliquer ; soft-delete/anonymisation des comptes (`account_status = 'DELETED'`, jamais `ON DELETE CASCADE` sur transactions) ; snapshots immuables des paniers validés.

### Paradigmes relationnels avancés
1. **Polymorphisme EAV :** table "Informations" rattachée à n'importe quelle entité via `(target_type, target_id)` avec index composite `(target_type, target_id)` (anti-DDoS).
2. **Polymorphisme prestataire :** `(provider_type: 'user' | 'team', provider_id)` ou deux FK optionnelles avec contrainte `CHECK` mutuellement exclusive (piège #2).
3. **Machine à états (Audit Trail) :** historique immuable des statuts (`DRAFT`, `PUBLISHED`, `ARCHIVED`, …) ; modifications de devis/paniers via `basket_changes` nécessitant accord bilatéral (piège #7).
4. **Structures récursives :** taxonomies/catégories via `parent_id` + requêtes SQL `WITH RECURSIVE`.

## 4. Authentification Frictionless & Sécurité `[SPEC]`

- **Connexion sans mot de passe :** codes PIN sécurisés ou Magic Links.
- **Hachage serveur :** Argon2 ou Bcrypt (comparaison timing-safe).
- **Sessions :** jeton signé (`AUTH_SECRET`) en cookie `HttpOnly` couplé à l'empreinte IP.
- **Résilience :** rate-limiting strict par IP (blocage après $N$ échecs) + index composites sur tables polymorphiques.
