# PLAN D'ACTION GLOBAL : ÉVOLUTION ET DURCISSEMENT DE `carte-topo`

> **Bilan (2026-11-30) :** les tâches T1.1 à T5.2 sont codées. Ce qui est vérifié, ce qui ne l'est pas
> (conteneurs en local, iOS/Android) et la suite sont dans [../suivi.md](../suivi.md). Le texte ci-dessous
> est le plan d'origine, inchangé : ses chemins `docs/ATAK2026/` et `docs/00…08` désignent l'ancienne organisation.

> **Destinataire :** Agent de Développement Autonome  
> **Projet cible :** `acrodeinos/carte-topo`  
> **Méthodologie :** Protocole « Copier et Faire Mieux » (Synthèse sélective, préservation de l'ADN, exécution atomique et vérifiable).

---

## 1. CONTEXTE ET RÈGLES D'OR POUR L'AGENT

### 1.1 ADN du Projet à Préserver
`carte-topo` est une plateforme cartographique topographique et tactique complète articulée autour de trois briques :
1. **Frontend (`frontend/`)** : Application Expo / React Native (iOS, Android, Web) orientée terrain (couches IGN, coordonnées MGRS/UTM, altitude, réticule, marqueurs).
2. **Backend (`backend/`)** : API TypeScript avec base de données SQL et migrations versionnées.
3. **Harvester (`harvester/`)** : Worker asynchrone piloté par Redis, conçu autour d'adaptateurs modulaires pour collecter des données géographiques.

### 1.2 Directives Impératives d'Exécution
* **Atomisation :** Exécuter **une seule tâche à la fois**. Chaque tâche doit aboutir à un état compilable, testé et documenté.
* **Zéro Régression :** Ne jamais casser les suites de tests existantes (`backend/tests/*` et `harvester/tests/*`).
* **Anti-Surcharge (*No Bloat*) :** Privilégier les modules TypeScript purs et les dépendances déjà présentes dans les `package.json`. Toute nouvelle dépendance doit être justifiée par un gain critique.
* **Respect des Licences :** Ne jamais copier de code sous licence copyleft restrictive (`GPL`/`AGPL`). Réimplémenter les concepts architecturaux proprement en TypeScript.
* **Priorisation :** L'ordre d'exécution suit le score de priorité :
  $$S = \frac{I \times A}{E}$$
  où $I \in [1, 10]$ est l'Impact, $A \in [1, 10]$ l'Alignement ADN ($A \ge 5$ obligatoire), et $E \in [1, 10]$ l'Effort.

---

## 2. MATRICE GLOBALE : DÉFAUTS $\rightarrow$ AMÉLIORATIONS

| ID | Défaut Identifié | Amélioration Cible (« Faire Mieux ») | Inspiration Concurrente | $I$ | $A$ | $E$ | Score ($S$) | Phase |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **T1.1** | Absence de CI/CD à la racine | Pipeline GitHub Actions unifié (`backend`, `frontend`, `harvester`) | QField / MapLibre | 9 | 9 | 2 | **40.5** | Phase 1 |
| **T1.2** | Zéro test unitaire côté Frontend | Tests unitaires Géodésie (`mgrs`, `utm`, `measure`) & Store (`markers-store`) | MapLibre / Proj4 | 9 | 10 | 3 | **30.0** | Phase 1 |
| **T2.1** | Lien symbolique fragile `harvester/shared-db` | Workspace npm partagé (`packages/shared-db`) portable Windows/Linux/Docker | Monorepos modernes | 8 | 8 | 3 | **21.3** | Phase 2 |
| **T2.2** | Dette prototype `docs/ATAK2026/` & résidus Expo | Nettoyage des assets par défaut et isolation claire de l'archive prototype | Hygiène open source | 6 | 8 | 2 | **24.0** | Phase 2 |
| **T3.1** | Absence d'Import/Export de données terrain | Module TS pur GPX / GeoJSON / KML (portage amélioré de `Exporters.swift`) | ATAK / OsmAnd | 8 | 10 | 4 | **20.0** | Phase 3 |
| **T4.1** | Synchronisation hors-ligne vulnérable aux conflits | File d'attente transactionnelle Offline-First + résolution de conflits | QField | 9 | 9 | 6 | **13.5** | Phase 4 |
| **T4.2** | Dépendance au réseau pour les cartes IGN | Gestionnaire de zones hors-ligne (Cache tuiles / support PMTiles) | Organic Maps / PMTiles | 10 | 10 | 7 | **14.3** | Phase 4 |
| **T5.1** | Harvester limité à des adaptateurs d'exemple | Adaptateurs de production (OSM/Overpass, data.gouv.fr) + résilience HTTP | Pipelines ETL géo | 7 | 8 | 5 | **11.2** | Phase 5 |
| **T5.2** | Limité aux marqueurs ponctuels (sans grille/traces) | Overlay grille MGRS visuelle + support des traces/polylignes et profil altimétrique | ATAK / OsmAnd | 8 | 9 | 6 | **12.0** | Phase 5 |

---

## 3. FEUILLE DE ROUTE DÉTAILLÉE PAR PHASE

---

### PHASE 1 : SOCLE DE FIABILITÉ, TESTS ET CI/CD

#### Tâche T1.1 — Pipeline CI/CD Unifié à la Racine
* **Défaut corrigé :** Seul `docs/ATAK2026/.github/workflows/ios.yml` existe. Le code de production (`backend`, `frontend`, `harvester`) n'est pas vérifié automatiquement à chaque push ou PR.
* **Approche « Faire Mieux » :** Créer un workflow modulaire avec détection de changements par dossier (jobs parallèles) et mise en cache npm pour des exécutions rapides ($< 2$ minutes).
* **Fichiers cibles :**
  * `[CRÉER]` `.github/workflows/ci.yml`
* **Spécifications techniques :**
  * Job `backend` : `npm ci`, vérification TypeScript (`tsc --noEmit`), exécution des tests (`backend/tests/api.test.ts`, `markers.test.ts`).
  * Job `harvester` : `npm ci`, `tsc --noEmit`, exécution de `harvester/tests/harvester.test.ts`.
  * Job `frontend` : `npm ci`, lint (`eslint`), `tsc --noEmit`, exécution des nouveaux tests unitaires (T1.2).
* **Critères d'acceptation (DoD) :**
  * Le fichier YAML est valide et tous les jobs passent au vert localement et sur GitHub Actions.

#### Tâche T1.2 — Tests Unitaires Géodésie & Store Frontend
* **Défaut corrigé :** Les calculs critiques (`mgrs.ts`, `utm.ts`, `measure.ts`, `format.ts`) et la logique d'état (`markers-store.ts`) ne sont couverts par aucun test. Une erreur de projection sur le terrain est critique.
* **Approche « Faire Mieux » :** Tester les conversions aller-retour (WGS84 $\leftrightarrow$ UTM $\leftrightarrow$ MGRS) sur des points géographiques de référence (France métropolitaine, zones limites de fuseaux UTM, hémisphère Sud, méridien de Greenwich) avec une tolérance d'erreur inférieure à $1\text{ m}$.
* **Fichiers cibles :**
  * `[MODIFIER]` `frontend/package.json` (ajout script `test` avec Vitest ou Jest selon la config Expo).
  * `[CRÉER]` `frontend/src/lib/geo/__tests__/mgrs.test.ts`
  * `[CRÉER]` `frontend/src/lib/geo/__tests__/utm.test.ts`
  * `[CRÉER]` `frontend/src/lib/geo/__tests__/measure.test.ts`
  * `[CRÉER]` `frontend/src/state/__tests__/markers-store.test.ts`
* **Spécifications techniques :**
  * Tester les cas limites : latitudes extrêmes ($\pm 80^\circ$), distance nulle, azimut plein Nord ($0^\circ / 360^\circ$), ajout/modification/suppression de marqueurs dans le store avec persistance mockée.
* **Critères d'acceptation (DoD) :**
  * Couverture $\ge 90\%$ sur `frontend/src/lib/geo/`.
  * Commande `npm test` dans `frontend/` passe sans erreur.

---

### PHASE 2 : ASSAINISSEMENT ARCHITECTURAL & DETTE TECHNIQUE

#### Tâche T2.1 — Remplacement de `harvester/shared-db` par un Package Partagé
* **Défaut corrigé :** `harvester/shared-db` est un lien symbolique (17 octets) qui casse facilement sous Windows, Git sans symlinks ou certains contextes de build Docker.
* **Approche « Faire Mieux » :** Mettre en place un `package.json` racine avec `workspaces` npm (`packages/shared-db`, `backend`, `harvester`) pour partager le schéma de base de données et les types TypeScript proprement.
* **Fichiers cibles :**
  * `[CRÉER]` `package.json` (à la racine, définissant les workspaces).
  * `[CRÉER]` `packages/shared-db/package.json` et `packages/shared-db/src/schema.ts` (migré depuis `backend/src/db/schema.ts`).
  * `[SUPPRIMER]` `harvester/shared-db`.
  * `[MODIFIER]` `backend/src/db/schema.ts`, `harvester/src/db/schema.ts`, `backend/Dockerfile`, `harvester/Dockerfile`, `compose.yaml`.
* **Critères d'acceptation (DoD) :**
  * `docker compose build` réussit intégralement sur Linux et Windows sans dépendre des symlinks.
  * Les tests `backend` et `harvester` passent toujours.

#### Tâche T2.2 — Nettoyage du Dépôt et Isolation du Prototype `ATAK2026`
* **Défaut corrigé :** Présence de fichiers issus du générateur Expo (`reset-project.js`, logos React/Expo) et confusion entre l'application principale (`frontend/`) et le prototype Swift/PWA dans `docs/ATAK2026/`.
* **Approche « Faire Mieux » :** Purger les fichiers inutiles pour alléger le bundle et documenter clairement le statut d'archive/référence de `docs/ATAK2026/` (ou le déplacer vers un dossier `archive/` explicitement exclu des outils de build/lint).
* **Fichiers cibles :**
  * `[SUPPRIMER]` `frontend/scripts/reset-project.js`
  * `[SUPPRIMER]` `frontend/assets/images/react-logo*.png`, `expo-badge*.png`, `tutorial-web.png` (après vérification qu'aucun composant ne les importe).
  * `[MODIFIER]` `README.md` et `docs/00_sommaire.md` pour clarifier l'architecture active vs l'archive `ATAK2026`.
* **Critères d'acceptation (DoD) :**
  * Aucune référence morte (`grep` sur les noms de fichiers supprimés = 0 résultat).
  * Le build web et mobile d'Expo démarre sans avertissement d'asset manquant.

---

### PHASE 3 : INTEROPÉRABILITÉ TERRAIN (IMPORT / EXPORT)

#### Tâche T3.1 — Module d'Import/Export Universel (GPX, GeoJSON, KML)
* **Défaut corrigé :** L'utilisateur ne peut ni exporter ses marqueurs vers un GPS/logiciel SIG/ATAK, ni importer une trace ou des points d'intérêt existants dans `frontend/`, alors que cette logique existait dans `docs/ATAK2026/CarteTopo/Export/Exporters.swift`.
* **Approche « Faire Mieux » :** Créer un moteur de sérialisation/désérialisation en TypeScript pur (sans bibliothèque XML lourde), compatible mobile (partage natif via `expo-sharing` / `expo-file-system`) et web (téléchargement Blob).
* **Fichiers cibles :**
  * `[CRÉER]` `frontend/src/lib/geo/export.ts` (générateurs GPX 1.1, GeoJSON RFC 7946, KML 2.2).
  * `[CRÉER]` `frontend/src/lib/geo/import.ts` (parseurs tolérants aux erreurs avec validation des coordonnées).
  * `[CRÉER]` `frontend/src/lib/geo/__tests__/import-export.test.ts`
  * `[MODIFIER]` `frontend/src/components/markers/marker-list.tsx` (ajout des boutons Importer / Exporter).
* **Spécifications techniques :**
  * Échappement XML strict (`&`, `<`, `>`, `"`, `'`) dans GPX et KML pour éviter toute corruption de fichier.
  * Conservation des métadonnées : nom, description, altitude, horodatage ISO 8601, catégorie/icône du marqueur.
* **Critères d'acceptation (DoD) :**
  * Un export puis ré-import (round-trip) en GPX, GeoJSON et KML restitue 100 % des marqueurs sans perte de précision.

---

### PHASE 4 : RÉSILIENCE HORS-LIGNE (OFFLINE-FIRST)

#### Tâche T4.1 — Synchronisation Transactionnelle Offline-First
* **Défaut corrigé :** Sur le terrain sans réseau, la création/modification/suppression de marqueurs risque de se désynchroniser ou d'écraser les données serveur à la reconnexion.
* **Approche « Faire Mieux » :** S'inspirer de QField en implémentant un journal d'opérations locales (*Outbox Queue*) dans `markers-store.ts` avec identifiants UUID générés côté client, horodatage `updatedAt` et statut explicite (`synced`, `pending`, `conflict`, `error`).
* **Fichiers cibles :**
  * `[MODIFIER]` `frontend/src/state/markers-store.ts`
  * `[MODIFIER]` `frontend/src/state/markers-context.tsx`
  * `[MODIFIER]` `frontend/src/lib/markers-api.ts`
  * `[MODIFIER]` `frontend/src/components/markers/sync-badge.tsx` (affichage du nombre d'opérations en attente + action de forçage manuel).
  * `[MODIFIER]` `backend/src/routes/markers.ts` et `backend/src/db/markers-repo.ts` (support de l'idempotence via UUID client et comparaison `updated_at` pour éviter les écrasements silencieux).
* **Critères d'acceptation (DoD) :**
  * Scénario testé : Mode avion $\rightarrow$ Création + Édition + Suppression de marqueurs $\rightarrow$ Retour réseau $\rightarrow$ Synchronisation automatique sans doublon ni perte.

#### Tâche T4.2 — Gestionnaire de Cartes Hors-Ligne (Cache Tuiles / PMTiles)
* **Défaut corrigé :** L'affichage des couches IGN dépend d'une connexion active. En zone blanche, la carte devient inutilisable.
* **Approche « Faire Mieux » :** Inspirer l'ergonomie d'Organic Maps (sélection visuelle d'une zone rectangulaire, choix du niveau de zoom min/max, estimation exacte du nombre de tuiles et du poids en Mo avant téléchargement) tout en restant léger et compatible avec les flux IGN (`ign-layers.ts`).
* **Fichiers cibles :**
  * `[CRÉER]` `frontend/src/lib/offline/tile-calculator.ts` (calcul mathématique des tuiles $X/Y/Z$ pour une bounding box et estimation du poids).
  * `[CRÉER]` `frontend/src/lib/offline/offline-manager.ts` (téléchargement par lots avec pause/reprise, quota de stockage, purge).
  * `[CRÉER]` `frontend/src/app/offline.tsx` (écran de gestion des zones téléchargées, inspiré de `docs/ATAK2026/CarteTopo/Screens/OfflineScreen.swift`).
  * `[MODIFIER]` `frontend/src/components/map/topo-map.tsx` et `topo-map.web.tsx` (fallback automatique sur le cache local si hors-ligne).
* **Spécifications techniques :**
  * Respecter un plafond de requêtes concurrentes (ex. max 4 téléchargements simultanés) pour ne pas se faire bloquer par les serveurs IGN (HTTP 429).
  * Prévoir une architecture abstraite permettant d'ajouter ultérieurement la lecture directe d'archives **PMTiles**.
* **Critères d'acceptation (DoD) :**
  * Tests unitaires validant le calcul du nombre de tuiles dans `tile-calculator.ts`.
  * Une zone téléchargée reste navigable et zoomable après coupure réseau.

---

### PHASE 5 : ENRICHISSEMENT MÉTIER & DATA PIPELINE

#### Tâche T5.1 — Adaptateurs Harvester de Production & Résilience HTTP
* **Défaut corrigé :** `harvester/src/adapters/` ne contient que des fichiers d'exemple (`example.adapter.ts`, `example-photo.adapter.ts`).
* **Approche « Faire Mieux » :** Renforcer `http-client.ts` (backoff exponentiel, gestion du header `Retry-After`, timeout strict, User-Agent conforme) et implémenter deux adaptateurs métier immédiatement utiles pour la cartographie topo.
* **Fichiers cibles :**
  * `[MODIFIER]` `harvester/src/core/http-client.ts` (ajout retry/rate-limit).
  * `[CRÉER]` `harvester/src/adapters/overpass-poi.adapter.ts` (collecte de points d'eau, abris, refuges, sommets depuis OpenStreetMap Overpass API).
  * `[CRÉER]` `harvester/src/adapters/datagouv.adapter.ts` (connecteur générique pour jeux de données géographiques `data.gouv.fr`).
  * `[MODIFIER]` `harvester/tests/harvester.test.ts` (tests avec réponses HTTP mockées, y compris 429 et 503).
* **Critères d'acceptation (DoD) :**
  * Les adaptateurs insèrent des entités normalisées en base sans dupliquer les enregistrements existants (upsert idempotent).

#### Tâche T5.2 — Grille MGRS Visuelle & Traces / Itinéraires
* **Défaut corrigé :** La carte affiche les coordonnées MGRS du centre (`coord-strip.tsx`) mais ne dessine pas la grille MGRS sur la carte (contrairement à ATAK et à `MGRSGrid.swift`), et ne gère pas les polylignes/traces.
* **Approche « Faire Mieux » :** Calculer dynamiquement les lignes de grille MGRS visibles dans le viewport courant avec un pas adaptatif selon le niveau de zoom ($100\text{ km}$, $10\text{ km}$, $1\text{ km}$, $100\text{ m}$) sans dégrader le framerate ($60\text{ fps}$).
* **Fichiers cibles :**
  * `[CRÉER]` `frontend/src/lib/geo/mgrs-grid.ts` (génération de GeoJSON de lignes de grille pour le viewport).
  * `[MODIFIER]` `frontend/src/app/layers.tsx` (interrupteur d'activation de la grille MGRS + opacité des couches superposées).
  * `[MODIFIER]` `frontend/src/components/map/topo-map.tsx` et `topo-map.web.tsx` (rendu de la couche GeoJSON grille + support d'affichage des traces GPX importées en T3.1).
* **Critères d'acceptation (DoD) :**
  * La grille s'affiche proprement aux niveaux de zoom terrain ($Z \ge 10$) sans ralentissement mesurable.

---

## 4. BOUCLE DE VALIDATION DE L'AGENT AUTONOME

Pour **chaque tâche** de la liste ci-dessus, l'agent doit exécuter strictement le cycle suivant avant de passer à la tâche suivante :

1. **Analyse locale** : Lire les fichiers existants concernés et leurs tests associés pour respecter les conventions de style, de typage et de nommage.
2. **Implémentation minimale et propre** : Écrire le code sans modifier de fichiers hors du périmètre de la tâche.
3. **Vérification automatisée** :
   * Lancer le vérificateur de types (`tsc --noEmit`).
   * Lancer le linter (`eslint`).
   * Lancer les tests unitaires et d'intégration (`npm test`).
4. **Documentation** : Mettre à jour le `README.md` du module concerné et `docs/07_avancement_tests.md`.
5. **Commit atomique** : Produire un message de commit conventionnel (`feat(geo): ...`, `fix(harvester): ...`, `ci: ...`, `refactor(workspace): ...`) résumant le défaut corrigé et la validation effectuée.