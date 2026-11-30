# 04 — Ingestion Asynchrone, Cache API & Conteneur Harvester

> **Chapitre 4** | **Statut :** Socle Harvester `[IMPL]` + Optimisations avancées `[SPEC]` | **Maj :** 2026-11-27
> **Voir aussi :** [03_backend_db_modele.md](./03_backend_db_modele.md) (tables & `POST /api/harvest/:adapter`)

## 1. Cycle d'appel API (Local-First & Souveraineté)

1. **Lecture locale :** Hono interroge PostgreSQL (`locations` + fraîcheur `external_api_cache`).
2. **Cache valide :** réponse immédiate, zéro appel réseau.
3. **Cache absent/expiré :** Hono pousse un job `{ externalId, parentId? }` dans Redis et répond `202 Accepted` (ou sert le cache périmé en **Stale-While-Revalidate**).
4. **Harvester :** dépile selon le rate-limit du fournisseur, appelle l'API externe **1 fois** via `fetchJson`.
5. **ACL Zod :** valide et assainit le payload brut, convertit les coordonnées en WGS 84 (`SRID=4326`).
6. **Persistance atomique (transaction SQL) :** upsert `external_api_cache` (brut JSONB) + upsert table métier `ON CONFLICT (source, external_id) DO UPDATE`.
7. **Hydratation enfants :** extrait les IDs sous-ressources et les reprogramme via `dispatchNextJob`.

## 2. Architecture réelle du Harvester `[IMPL]`

| Fichier (`harvester/src/`) | Responsabilité |
| :--- | :--- |
| `index.ts` | Enregistre adaptateurs actifs (`HARVESTER_ENABLE_EXAMPLE=1`), démarre workers, sonde `GET :3001/health` (DB+Redis), arrêt propre `SIGINT`/`SIGTERM` (attend fin job actif, guardrail 10 s). |
| `config/redis.ts` | Parse `REDIS_URL` → options BullMQ + `redisLabel()` sans credentials. |
| `db/client.ts` | Pool `postgres.js` (`HARVESTER_DB_POOL`, déf. 5) + instance Drizzle + `checkDatabaseHealth()`. |
| `db/schema.ts` | Ré-exporte `../../shared-db/schema.js` (monté `:ro,z` depuis `backend/src/db`). |
| `core/base-adapter.ts` | Contrats `JobPayload`, `RateLimit`, `BaseAdapter`, `AdapterError(msg, code, retryable=false)`, `requireBaseUrl(envVar)`. |
| `core/queue-manager.ts` | Files `harvest-<name>`, `jobId` SHA1 dédupliqué sur fenêtre 60 s, `dispatchNextJob()`, `startWorker()`, `checkRedisHealth()`, `closeQueues()`. |
| `core/http-client.ts` | `fetchJson<T>()` + `HttpError` + `parseRetryAfter()`. |
| `adapters/example*.ts` | Adaptateurs démo (`example` + enfant `example-photos`), désactivés par défaut. |

### Garanties clés implémentées
- **Payload minimal :** jobs = `{ externalId, parentId? }` uniquement (jamais de payload métier dans Redis).
- **Noms & IDs BullMQ-safe :** `:` interdit par BullMQ → `queueName()` sanitise en `harvest-<name>`, `jobId()` = `sha1(JSON.stringify([adapter, parentId ?? null, externalId, floor(now/60000)]))` (déduplique les rafales sur 60 s sans collision de délimiteur).
- **Retries BullMQ :** 5 tentatives, backoff exponentiel base 2 s (`removeOnComplete: 1000`, `removeOnFail: 5000`).
- **Client HTTP (`fetchJson`) :** valide protocole `http:`/`https:`, 4 tentatives (défaut), timeout 15 s, UA rotatif, backoff exponentiel + jitter 250 ms. Retry uniquement sur `408`, `425`, `>=500` et erreurs réseau. Fail fast sur `4xx` / JSON invalide / `AbortSignal`.
- **Gestion 429 :** `fetchJson` lève `HttpError(429, retryAfterMs, retryable=false)` → `startWorker` appelle `queue.rateLimit(max(retryAfterMs ?? 60_000, 1_000))` et lève `Worker.RateLimitError()` (gèle la file sans consommer de tentative).
- **Erreurs fatales :** `ZodError` et `AdapterError` non réessayable sont encapsulés dans `UnrecoverableError` (stoppe les retries inutiles).

## 3. Recette : Ajouter un adaptateur réel

1. Créer `harvester/src/adapters/<source>.adapter.ts` (≤ 100 lignes, modèle `example.adapter.ts`).
2. Définir un schéma Zod strict du payload brut + `requireBaseUrl('HARVESTER_<SOURCE>_URL')`.
3. Configurer `BaseAdapter`: `name` stable (slug minuscule), `rateLimit: { max, durationMs }` d'après le quota du fournisseur, `concurrency`.
4. Exécuter dans une seule transaction `getDb().transaction(async (tx) => { ... })` :
   - Upsert `externalApiCache` (`cacheKey: "${SOURCE}:${raw.id}"`, `expiresAt` selon TTL).
   - Upsert table métier (`target: [locations.source, locations.externalId]`, `geom: sql\`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)\``).
5. Reprogrammer les sous-ressources via `dispatchNextJob('<source>-<child>', { externalId, parentId })`.
6. Enregistrer dans `harvester/src/index.ts` (piloté par variable d'env serveur) et ajouter les tests Zod/idempotence/rate-limit dans `harvester/tests/`.

## 4. Optimisations réseau & persistance avancées `[SPEC]`

| Mécanisme | Rôle & Implémentation cible |
| :--- | :--- |
| **SWR (Stale-While-Revalidate)** | Servir la donnée expirée immédiatement + enfiler un refresh async (TTL long: référentiels, moyen: géocodage, court: aperçus). |
| **Delta HTTP (`ETag` / `304`)** | Stocker `etag` (colonne déjà présente dans `external_api_cache`) / `Last-Modified`, envoyer `If-None-Match` ; sur `304`, prolonger `expires_at` sans re-télécharger. |
| **Negative Caching & `exclude_ids`** | Passer les IDs déjà connus si l'API le permet, sinon filtrer en mémoire avant upsert pour ne traiter que le delta. |
| **Filtre de Bloom (Redis)** | Pour catalogues massifs (millions d'entrées) : vérifier l'existence d'un ID en RAM avant tout `SELECT` SQL. |
| **Déduplication en vol** | `Map<RequestHash, Promise<Response>>` côté serveur pour mutualiser les requêtes simultanées identiques. |
| **Merge non destructif** | `COALESCE(new.field, old.field)` sur champs externes ; **jamais** écraser les enrichissements locaux (tags, notes) ; garder `payload` JSONB brut pour re-normalisation ultérieure. |
| **Tables futures & Complétude** | Ajouter `entity_relations(parent_type, parent_id, child_type, child_id, relation)`, `provider_sync_state(source, last_sync_at, cursor, error)` et `hash_signature` ; exposer `completeness: 'complete' \| 'partial' \| 'stale'`. |
