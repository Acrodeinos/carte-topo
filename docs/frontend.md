# Application (Expo)

> **Maj :** 2026-11-30 · Interface : [design/ux-ui.md](./design/ux-ui.md)

## 1. Écrans (`frontend/src/app/`)

| Fichier | Écran |
| :--- | :--- |
| `_layout.tsx` | Polices, fournisseurs d'état, pile de navigation |
| `(tabs)/_layout.tsx` | Barre d'onglets Carte · Calques · Réglages |
| `(tabs)/index.tsx` | **Carte** : recherche, coordonnées, repères, grille, traces, échelle, position |
| `(tabs)/layers.tsx` | **Calques** : couches IGN, grille et traces, format, azimuts, nord |
| `(tabs)/settings.tsx` | **Réglages** : repères, traces, import/export, synchro et conflits |
| `offline.tsx` | Cartes hors ligne |
| `status.tsx` | État de l'API, de la base, de Redis et entités collectées |

Un écran hors onglet se place à la racine de `app/` (pile), pas dans `(tabs)/`.

## 2. Modules

| Dossier | Contenu |
| :--- | :--- |
| `lib/geo/` | Coordonnées, mesures, grille, échange de fichiers, profils (pur, testé) |
| `lib/offline/` | Tuiles, téléchargement, zones, stockage (`.ts` natif, `.web.ts` Web) |
| `lib/files/` | Enregistrer / choisir un fichier selon la plateforme |
| `lib/` | `api`, `markers-api`, `ign-layers`, `ign-geocode`, `storage`, `config` |
| `state/` | Contextes `settings`, `markers`, `tracks`, `offline`, `focus` ; logique pure de synchro |
| `components/map/` | Carte native et Web, superpositions, outils |
| `components/{markers,tracks,offline,settings,ui}/` | Interface par domaine |
| `hooks/` | Position, altitude, superpositions, repli hors ligne |

## 3. État et persistance

Chaque contexte lit `AsyncStorage` au démarrage puis écrit à chaque changement (clés dans `lib/storage.ts`).
La logique non triviale est dans des fonctions pures sans React (`markers-store`, `outbox`, `sync-engine`,
`import-plan`), testées avec `node:test`.

## 4. Carte : deux implémentations, mêmes propriétés

| | Natif (`topo-map.tsx`) | Web (`topo-map.web.tsx`) |
| :--- | :--- | :--- |
| Moteur | MapLibre React Native | maplibre-gl, chargé à la demande |
| Hors ligne | Fichiers locaux quand l'IGN ne répond plus | Protocole « cache d'abord » |
| Repères | Vues natives | Boutons HTML |

Le contrat est `components/map/map-types.ts` : toute évolution se fait des deux côtés.

## 5. API

`lib/api.ts` : délai 8 s, annulation, `ClientApiError(status, code, message, details)`.

## 6. Qualité

`npm run lint`, `npm run typecheck`, `npm test` (échoue sous 90 % de couverture des lignes ou des fonctions
de `lib/geo/`), `npx expo export --platform web`.
Les tests s'exécutent sous Node : un module testé n'importe pas React Native, et utilise des chemins relatifs.
