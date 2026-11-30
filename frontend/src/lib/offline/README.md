# `lib/offline` — tuiles hors ligne

| Fichier | Rôle |
| :--- | :--- |
| `tile-calculator` | Tuiles d'une emprise, estimation du poids (pur) |
| `download` | File de téléchargement bornée ; interfaces `TileSource` / `TileStore` |
| `zones` | Limites, purge, niveaux disponibles |
| `tile-store.ts` / `.web.ts` | Fichiers (natif) ou Cache Storage (Web) |
| `fetch-tile` | Requête IGN d'une tuile |

Détail : [`../../../../docs/fonctionnalites/cartes-hors-ligne.md`](../../../../docs/fonctionnalites/cartes-hors-ligne.md).
