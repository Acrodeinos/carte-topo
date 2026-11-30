# Backend — API Hono, Drizzle, PostGIS

API de synchronisation des repères, de lecture des entités collectées et de déclenchement des collectes.

```bash
npm ci                        # à la racine du dépôt (workspaces)
npm run typecheck -w backend
npm test -w backend
```

En conteneur : lancé par `./start.sh` ou `.\start.ps1`, port `API_PORT` (3000).

Référence : [`../docs/backend.md`](../docs/backend.md).
