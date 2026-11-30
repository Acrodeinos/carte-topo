# **The Universal Stack**

**AI-Native. File-Based. Spatial by Design.**

L'architecture de référence pour les applications modernes. Déployez une plateforme sans compromis sur le Web, iOS et Android à partir d'une seule base de code. Propulsée par un moteur géospatial avancé et une modélisation de données d'une flexibilité absolue.

## **🌍 Compatibilité Universelle**

**Tout le développement est nativement compatible avec la génération en application Android et iOS et single pages app Web.**

| Cible | Mode de rendu | Lancement |
| :---- | :---- | :---- |
| **Web (SPA)** | React Native Web + Expo Router, rendu statique/SPA | `./start.sh` puis touche `w` |
| **Android** | Application native via Expo / EAS Build | `./start.sh` puis touche `a`, ou `eas build --platform android` |
| **iOS** | Application native via Expo / EAS Build | Sur macOS : `./start.sh` puis `i`. Sur Linux : `eas build --platform ios` |

Cette unicité de code source garantit des parcours, des composants et des styles identiques sur les trois cibles, sans duplication de développement.

## **⚡️ La Promesse : Zéro Frictions, Performance Maximale**

Nous avons éliminé la complexité pour ne garder que l'essentiel : une stack Full-TypeScript, de la base de données jusqu'à l'interface utilisateur, orchestrée par un routage unifié.

### **1\. Interface Universelle**

Une expérience native sur chaque écran, construite sur **React Native** et **Expo**.

* **Routage File-Based :** Géré par Expo Router. Une architecture d'URL unifiée pour le Web (SEO-ready avec SSR) et des Deep Links transparents sur mobile.  
* **Write Once, Run Anywhere :** Lancez votre environnement Web, simulateurs iOS ou Android d'une seule commande.

### **2\. Typage Absolu de Bout en Bout**

Oubliez les ruptures de contrat entre le client et le serveur.

* **Backend Véloce :** API motorisée par **Hono (TypeScript)**, conçue pour la rapidité et la modularité.  
* **ORM Déclaratif :** **Drizzle ORM** assure une modélisation pure en TypeScript et une synchronisation parfaite des types jusqu'au frontend, sans génération de code intermédiaire.

### **3\. Intelligence Géospatiale & Flexibilité Métier**

Une fondation de données prête pour la complexité du monde réel, propulsée par **PostgreSQL 16** et **PostGIS**.

* **Spatial by Default :** Typage spatial natif et indexation (GIST) pour des calculs de proximité instantanés.  
* **Modélisation Polymorphique (EAV) :** Rattachez dynamiquement des attributs à n'importe quelle entité.  
* **Machine à États Intégrée :** Historique immuable et audit trail natif pour chaque objet.  
* **Structures Récursives :** Hiérarchies infinies modélisées nativement en SQL.

### **4\. Sécurité Invisible**

Une approche qui protège vos utilisateurs sans les ralentir.

* **Frictionless Auth :** Authentification par Magic Links ou codes PIN. Pas de mots de passe complexes à retenir.  
* **Sécurité Renforcée :** Hachage cryptographique (Argon2/Bcrypt), sessions par cookies HttpOnly, protection anti-DDoS et Rate-limiting strict couplé à l'empreinte IP.

## **🛠 L'Écosystème Technologique**

| Couche | Technologie | Rôle |
| :---- | :---- | :---- |
| **Frontend** | Expo / React Native | Rendu natif universel (Web, iOS, Android) |
| **Routage** | Expo Router | File-based routing, SSR, Deep Linking |
| **Backend API** | Hono (TypeScript) | Logique métier performante et typée |
| **Harvester** | Node.js + BullMQ + Zod | Ingestion asynchrone, rate-limiting, normalisation et upsert PostGIS |
| **Files d'attente** | Redis 7 | Quotas par fournisseur, reprises et idempotence |
| **ORM** | Drizzle ORM | Mapping relationnel, types partagés |
| **Base de données** | PostgreSQL 16 | Persistance relationnelle robuste |
| **Moteur Spatial** | PostGIS | Calculs géographiques et indexation |
| **Orchestration** | Podman (Fedora 44) / Docker Compose | Conteneurs compatibles, détection automatique |

## **🚀 Déploiement : L'Infrastructure as Code**

L'ensemble du cycle de vie de l'application est automatisé, du développement au déploiement en production.

### **Cloud Compilation (EAS)**

Générez vos binaires natifs sans jamais ouvrir Xcode ou Android Studio.

\# Déploiement Android (Play Store)  
eas build \--platform android \--profile production

\# Déploiement iOS (App Store / TestFlight)  
eas build \--platform ios \--profile production

### **Backend Conteneurisé**

Toute l'infrastructure serveur (API, harvester, Redis, base de données) et les volumes géospatiaux sont isolés et pilotés par un fichier compose.yaml central.

```bash
# Lancement automatique : aucune option, aucune installation manuelle
./start.sh

# Ctrl-C arrête Expo et l'infrastructure (nettoyage automatique).
# Arrêt manuel si nécessaire :
podman-compose down    # ou : docker compose down
```

`start.sh` est pensé pour **Fedora 44 (Ultramarine / Podman rootless)** et reste compatible Docker :

- détection de `COMPOSE_CMD`, `podman-compose`, `podman compose`, `docker compose`, `docker-compose` ;
- **installation automatique** des dépendances manquantes (Podman, podman-compose, Node.js 20+, npm, curl) via `dnf`, `apt-get`, `pacman` ou `zypper` ;
- gestion des droits administrateur testée dans l'ordre `root`, `sudo -n`, `sudo` interactif, `pkexec`, `doas` ;
- étiquetage SELinux `:z`, volumes nommés pour `node_modules`, attente active de `/health`, arrêt propre sur `Ctrl-C` ;
- génération d'un `frontend/.env` public uniquement (les secrets serveur restent côté backend).

## **📚 Documentation (Chapitres 00 → 08)**

Documentation structurée par chapitres, économe en tokens et optimisée pour les agents IA — point d'entrée : [**`docs/00_sommaire.md`**](./docs/00_sommaire.md).

| Ch. | Document | Contenu |
| :-: | :---- | :---- |
| 00 | [`docs/00_sommaire.md`](./docs/00_sommaire.md) | Sommaire, routage IA, arborescence, commandes & matrice `[IMPL]`/`[SPEC]` |
| 01 | [`docs/01_architecture_infra.md`](./docs/01_architecture_infra.md) | Stack + versions, invariants, Compose/Podman, `start.sh`, `.env`, EAS |
| 02 | [`docs/02_regles_ia_pieges.md`](./docs/02_regles_ia_pieges.md) | Règles obligatoires (≤ 100 lignes, sécurité) & 23 anti-patterns |
| 03 | [`docs/03_backend_db_modele.md`](./docs/03_backend_db_modele.md) | API Hono, Drizzle/PostGIS, migrations + modèle cible EAV/États/Auth |
| 04 | [`docs/04_api_cache_harvester.md`](./docs/04_api_cache_harvester.md) | Souveraineté, cache/SWR/ETag/Bloom, Harvester BullMQ/Zod & adaptateurs |
| 05 | [`docs/05_frontend_spa_offline.md`](./docs/05_frontend_spa_offline.md) | Expo Router (Web/Android/iOS), SPA ancrée/ScrollSpy, Zero CLS, offline & SEO |
| 06 | [`docs/06_charte_ux_ui.md`](./docs/06_charte_ux_ui.md) | Jakob/Hick/Fitts, tokens `theme.ts`, verre empilé (≤ 3 cartes), tags & accessibilité AA/senior |
| 07 | [`docs/07_avancement_tests.md`](./docs/07_avancement_tests.md) | État réel, suites de tests, validations & roadmap prioritaire |
| 08 | [`docs/08_protocoles_templates.md`](./docs/08_protocoles_templates.md) | Protocole « Copier et Faire Mieux » & modèle de document de fonctionnalité |

*Conçu pour l'échelle. Bâti pour la vitesse.*