# Scripts

| Script | Rôle | Appelé par |
| :--- | :--- | :--- |
| `ensure-dependencies.sh` / `.ps1` | Vérifie et installe Node, le moteur Compose, curl | `start.sh` / `start.ps1` |
| `prepare-environment.sh` / `.ps1` | `.env`, `data/`, `frontend/.env` public, dépendances de l'application | idem |
| `ci-changes.sh` | Détecte les parties modifiées | CI |
| `smoke-test.sh` | Vérifie la pile démarrée (API, PostGIS, Redis, worker, upsert) | CI, à la main |

Un script = une responsabilité, ≤ 100 lignes. Les `.ps1` sont en UTF-8 avec BOM, les `.sh` en fins de ligne LF.

Lancement et dépannage : [`../docs/exploitation.md`](../docs/exploitation.md).
