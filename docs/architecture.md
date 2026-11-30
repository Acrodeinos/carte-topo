# Architecture

> Versions de référence : les `package.json` et `compose.yaml`. **Maj :** 2026-11-30

## 1. Vue d'ensemble

```mermaid
flowchart LR
  subgraph Appareil
    APP[App Expo<br/>Web · iOS · Android]
    LOC[(Stockage local<br/>repères, file, traces, tuiles)]
    APP <--> LOC
  end
  APP -->|tuiles, géocodage, altitude| IGN[Géoplateforme IGN]
  APP -->|/api/markers| API[Backend Hono :3000]
  API --> DB[(PostgreSQL 16 + PostGIS)]
  API -->|POST /api/harvest| R[(Redis 7 · BullMQ)]
  R --> W[Harvester :3001]
  W -->|HTTP + Zod| EXT[OpenStreetMap · data.gouv.fr]
  W -->|upsert| DB
```

L'application parle **directement** à l'IGN : la carte fonctionne sans le serveur. Le serveur ne sert
qu'à synchroniser les repères et à stocker les données collectées.

## 2. Technologies

| Couche | Choix | Dossier |
| :--- | :--- | :--- |
| Application | Expo 57, React Native 0.86, React 19, Expo Router, MapLibre (natif) / maplibre-gl (Web) | `frontend/` |
| API | Hono, Zod, Drizzle ORM, postgres.js | `backend/` |
| Worker | BullMQ, Zod, Drizzle | `harvester/` |
| Schéma partagé | Drizzle (`@carte-topo/shared-db`) | `packages/shared-db/` |
| Données | PostgreSQL 16 + PostGIS 3.4, Redis 7 (AOF) | `compose.yaml` |
| Exécution | Node 22+, conteneurs Podman ou Docker | `docker/`, `scripts/` |

## 3. Arborescence

```text
.
├── package.json            # Workspaces npm : packages/shared-db, backend, harvester
├── compose.yaml            # backend, harvester, redis, database
├── start.sh · start.ps1    # Lancement complet (Linux/macOS · Windows)
├── .github/workflows/      # CI
├── docker/                 # Entrypoint commun des conteneurs Node
├── scripts/                # Préparation de l'environnement, CI, test de la pile
├── packages/shared-db/     # Schéma Drizzle unique
├── backend/                # API + migrations SQL
├── harvester/              # Adaptateurs de collecte
├── frontend/               # Application (lockfile indépendant, hors workspaces)
│   └── src/{app,components,hooks,lib,state,constants}
├── database/               # Notes de sauvegarde (données dans ./data, hors Git)
├── docs/
└── archive/                # Prototype ATAK2026 (non compilé, non testé)
                            # Sa web app publiée reste dans docs/ATAK2026/
```

## 4. Invariants

1. **Local d'abord.** Toute action de l'utilisateur est appliquée et enregistrée sur l'appareil avant tout réseau.
2. **Aucune perte silencieuse.** Une écriture refusée ou concurrente devient un état visible (`conflict`, `error`).
3. **Données externes identifiées** par `(source, external_id)`, jamais inventées ; le brut est conservé.
4. **Idempotence.** Rejouer un envoi ou une collecte ne crée aucun doublon.
5. **Aucun appel externe dans une requête de l'API** : elle empile un travail et répond `202`.
6. **Source unique du schéma** : `packages/shared-db/src/schema.ts` + migrations SQL du backend.
7. **Peu de dépendances** : TypeScript pur quand c'est raisonnable (géodésie, XML, tuiles).

## 5. Sécurité : état actuel

- ⚠️ **Aucune authentification.** Quiconque atteint l'API lit, modifie et supprime les repères, et peut
  déclencher des collectes. Ne pas exposer l'API sur Internet en l'état.
- En place : validation Zod de toutes les entrées, `secureHeaders()`, CORS explicite, bornes sur les listes,
  filtre d'URL contre les adresses internes pour les ressources tierces.
- Les secrets restent dans `.env` (racine) ; seules `EXPO_PUBLIC_*` et `PORT` vont à l'application.
