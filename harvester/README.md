# Harvester — collecte de données géographiques

Worker BullMQ : dépile les travaux, respecte le débit de chaque fournisseur, valide avec Zod et
upserte dans PostGIS.

```bash
npm ci                          # à la racine du dépôt (workspaces)
npm run typecheck -w harvester
npm test -w harvester
```

`tests/integration/persist.ts` demande un vrai PostGIS : il est lancé par `scripts/smoke-test.sh`.

Adaptateurs, variables et recette d'ajout : [`../docs/harvester.md`](../docs/harvester.md).
