# Archive

Dossiers conservés **en référence**. Ils ne sont ni compilés, ni testés, ni inclus dans la CI ou les images.

| Dossier | Contenu | Remplacé par |
| :--- | :--- | :--- |
| `ATAK2026/` | Prototype SwiftUI de la même carte topo, et scripts du fond de carte | `frontend/` |

⚠️ La **web app** et l'aperçu du prototype restent dans [`../docs/ATAK2026/`](../docs/ATAK2026/README.md) :
GitHub Pages les publie à cette adresse.

Le white paper d'interface, toujours en vigueur, a été déplacé dans
[`../docs/design/white-paper-ui.md`](../docs/design/white-paper-ui.md). Les fonds de carte intégrés
(`Resources/BaseMap/`, `docs/ATAK2026/webapp/basemap/`, ≈ 47 Mo) sont hors Git et régénérables avec
`ATAK2026/scripts/fetch-basemap.ps1` puis `pack-basemap.ps1`.
