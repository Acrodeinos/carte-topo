# Suivi : état, vérifications, suite

> **Maj :** 2026-11-30

## 1. Réalisé

Les 9 tâches du [plan global](./plans/2026-11-30-plan-global.md) sont codées.

| Tâche | Contenu |
| :--- | :--- |
| T1.1 | CI GitHub Actions |
| T1.2 | Tests géodésie et repères ; 3 défauts corrigés (saisie vide, MGRS inégal, Svalbard) |
| T2.1 | Workspace `@carte-topo/shared-db` (fin du lien symbolique) |
| T2.2 | Résidus Expo supprimés, prototype déplacé dans `archive/` |
| T3.1 | Import/export GPX, KML, GeoJSON |
| T4.1 | File d'opérations, conflits, curseur serveur (3 défauts de synchro corrigés) |
| T4.2 | Cartes hors ligne |
| T5.1 | Adaptateurs OpenStreetMap et data.gouv.fr |
| T5.2 | Grille MGRS, traces, profil |

## 2. Commandes de validation

| Portée | Commande |
| :--- | :--- |
| Backend + harvester | `npm run typecheck`, `npm test`, `npm run build` (racine) |
| Application | `npm run lint`, `npm run typecheck`, `npm test`, `npx expo export --platform web` |
| Pile réelle | `docker compose up -d --wait` puis `bash scripts/smoke-test.sh` |

## 3. Vérifié le 2026-11-30 (Windows 11, Node 26)

- Tests : application 105/105 (`lib/geo` ≥ 99 % des lignes), backend 21/21, harvester 12/12 ; typage et lint.
- Export Web, depuis une copie hors OneDrive.
- Navigateur : tuiles IGN ; zone hors ligne téléchargée puis utilisée avec l'IGN bloqué ; import GPX
  (sélecteur de fichier simulé) ; trace, profil, grille ; conflit détecté et résolu — contre les **vraies
  routes** du backend avec un stockage en mémoire.
- Collecte réelle Overpass et data.gouv.fr (sans base).
- **CI GitHub** (commit `1a5390f`, Node 22) : tous les jobs réussis, dont la pile Compose — images construites,
  migrations sur PostGIS, repères (écriture, rejeu, suppression, `409`), file Redis, santé du worker et upsert
  idempotent de la collecte. Pages publiées accessibles.

## 4. Non vérifié

| Sujet | Comment le vérifier |
| :--- | :--- |
| iOS / Android : carte, hors ligne, partage et choix de fichiers, grille | Build de développement sur appareil |
| `start.ps1` de bout en bout | Poste Windows avec moteur de conteneurs |
| Images `node:22` avec Podman et SELinux | `./start.sh` sous Fedora |
| Application SwiftUI archivée | Mac |

## 5. Suite proposée

1. **Afficher sur la carte** les points collectés (`/api/locations?lat&lng&radiusKm`) : la collecte n'est pas
   encore visible des utilisateurs.
2. **Authentification** et propriété des repères avant toute exposition de l'API.
3. Valider sur appareils iOS et Android.
4. Service worker pour que la version Web démarre sans réseau.
5. Synchroniser les traces ; étiquettes de la grille ; KMZ.

## 6. Historique

- 2026-11-30 : plan global exécuté, documentation restructurée par sujet.
- 2026-11-29 : application Carte Topo (cartes IGN, repères, charte olive/ambre), lancement Windows.
- 2026-11-27 : socle backend, harvester et conteneurs.
