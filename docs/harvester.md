# Harvester (collecte de données)

> **Maj :** 2026-11-30

## 1. Cycle

1. `POST /api/harvest/<adaptateur>` empile `{ externalId, parentId? }` (identifiants seulement).
2. Le worker dépile au rythme du fournisseur, appelle la source, valide avec Zod.
3. Dans **une transaction** : cache brut + upsert des entités sur `(source, external_id)`.

## 2. Adaptateurs

| File | Activation | `externalId` | Résultat | Débit |
| :--- | :--- | :--- | :--- | :--- |
| `osm-poi` | `HARVESTER_ENABLE_OSM=1` | `sud,ouest,nord,est` (≤ 0,5° par côté) | Eau potable, sources, refuges, abris, sommets (source `osm`) | 1 / 10 s |
| `datagouv` | `HARVESTER_ENABLE_DATAGOUV=1` | identifiant d'une ressource GeoJSON | Points WGS 84, 20 000 au plus (source `datagouv`) | 2 / s |
| `example`, `example-photos` | `HARVESTER_ENABLE_EXAMPLE=1` | identifiant de démonstration | Modèle de référence | — |

```bash
curl -X POST http://localhost:3000/api/harvest/osm-poi \
  -H 'content-type: application/json' -d '{"externalId":"48.05,7.30,48.12,7.40"}'
```

**Licences :** données OpenStreetMap © contributeurs OSM (ODbL, attribution obligatoire) ; sur data.gouv.fr,
la licence est propre à chaque jeu. L'instance Overpass publique n'est pas destinée à un usage intensif.

## 3. Résilience (`core/`)

| Mécanisme | Comportement |
| :--- | :--- |
| Tentatives HTTP | 4, délai exponentiel ; `408`, `425`, `5xx` et erreurs réseau |
| `Retry-After` | Respecté sur `503` (30 s max) |
| `429` | La file du fournisseur est gelée, sans consommer de tentative |
| Limites | Délai de 15 s (40 s pour les gros appels), réponse ≤ 20 Mo, User-Agent unique |
| Retries BullMQ | 5, exponentiel ; `ZodError` et erreurs non réessayables arrêtent tout de suite |
| Doublons | `jobId` dédupliqué sur 60 s ; upsert idempotent |
| URL tierces | `https` et domaine public uniquement, y compris après redirection |

## 4. Ajouter un adaptateur

1. `adapters/<source>.adapter.ts` : une fabrique `create…Adapter(deps)` (voir `overpass-poi`), normalisation à part.
2. Schéma Zod de la réponse ; URL par variable d'environnement ; `rateLimit` selon le fournisseur.
3. Appeler `deps.persist({ source, cacheKey, raw, ttlMs, places })`.
4. L'inscrire dans `adapters/registry.ts`, déclarer sa variable dans `compose.yaml` et `.env.example`.
5. Tests avec réseau simulé (dont `429` et `503`) dans `harvester/tests/`.

## 5. Limites connues

- Une entité disparue de la source n'est pas supprimée en base.
- Les points collectés ne sont **pas encore affichés sur la carte** (liste dans « État du système »).
- Le filtre d'URL ne protège pas d'un domaine public résolvant vers une adresse interne.
