# `@carte-topo/shared-db`

Schéma Drizzle **unique**, consommé par `backend/` et `harvester/` via les workspaces npm.

- Toute évolution : `src/schema.ts` **et** une nouvelle migration SQL dans `backend/src/db/migrations/`.
- Les consommateurs importent le paquet compilé (`dist/`) ; leurs scripts `predev`, `pretypecheck`,
  `pretest` et `prebuild` le reconstruisent. En `npm run dev`, relancer le service après une modification.
