# Base de données

PostgreSQL 16 + PostGIS 3.4. Les données vivent dans `data/postgres` (hors Git), les files Redis dans
`data/redis`. Le schéma est dans `packages/shared-db/`, les migrations dans `backend/src/db/migrations/`.

Sauvegarde, restauration et remise à zéro : [`../docs/exploitation.md`](../docs/exploitation.md#5-base-de-données).
