# 02 — Règles IA Obligatoires & Registre des Pièges

> **Chapitre 2** | **Statut :** Obligatoire | **Maj :** 2026-11-29
> **Usage :** Consulter avant toute création, modification ou refactoring.

## 1. Règles d'ingénierie obligatoires

### Structure & Code
- **≤ 100 lignes par fichier de code** (SRP strict : séparer `types`, `repo/service`, `routes/controller`, sous-composants UI).
- **Atomicité :** modules réutilisables, agnostiques au cas d'usage, injections de dépendances (`AppDeps`, `LocationsDeps`, `HarvestDeps`) pour tests isolés.
- **Documentation locale :** chaque dossier logique possède un `README.md` court ; fonctions complexes (LLM, async, SQL spatial) commentées par JSDoc.
- **Source unique du schéma :** toute évolution DB se fait dans `backend/src/db/schema.ts` + nouvelle migration SQL dans `backend/src/db/migrations/` (jamais de duplication dans `harvester/`).

### Double validation & Sécurité
- **Front-End :** validation immédiate des formats (PIN, WGS 84, bornes), plafonnement `.slice(0, 200)`, feedback visuel non bloquant.
- **Back-End :** validation Zod indépendante sur params/query/body, `limit = Math.min(raw, 200)` + `LIMIT` SQL, `secureHeaders()`, CORS explicite, hachage timing-safe, rate-limiting.
- **Secrets :** jamais de clé privée ni `.env` racine dans `frontend/.env` ou `EXPO_PUBLIC_*`. Jamais de données personnelles dans les logs.

### Agent Loop & Robustesse
- **Boucles bornées :** `max_iterations` explicite (ex. `10`) sur tout workflow agentique pour éviter les boucles infinies sur erreur.
- **Timeouts stricts :** wall-clock timeout global + timeout par appel externe/HTTP (`fetchJson` 15 s, client frontend 8 s).
- **Idempotence :** toute écriture/action ré-exécutable sans doublon (`ON CONFLICT DO UPDATE`, `jobId` dédupliqué, vérif d'état avant action).
- **Erreurs explicites :** utiliser `ApiError` (backend), `HttpError`/`AdapterError` (harvester), `ClientApiError` (frontend). **Toujours** réinitialiser `loading` dans `finally` et annuler les requêtes au démontage (`AbortController`).
- **Contexte LLM :** tronquer/résumer les historiques longs pour ne pas saturer la fenêtre de contexte.

### Fiabilité & Propagation transverse
- **Cycle de fix :** reproduire → corriger la cause racine → chercher l'impact sur les autres endpoints/écrans/moteurs → ajouter un test de non-régression.
- **Sobriété :** pagination + index adaptés serveur ; listes virtualisées (>50 items), memoization, max 2 couches de flou client.
- **Fin de session :** synchroniser les chapitres impactés + [07_avancement_tests.md](./07_avancement_tests.md) ; inscrire tout nouveau piège majeur dans le tableau ci-dessous.

## 2. Registre des 23 Pièges & Anti-Patterns (à ne jamais reproduire)

| # | Anti-pattern / Symptôme | Règle / Remédiation obligatoire |
| :-: | :--- | :--- |
| 1 | Fichiers monolithiques (200–500 lignes) saturant le contexte LLM | Découper en modules SRP strictement **≤ 100 lignes**. |
| 2 | Supposer qu'un prestataire est toujours un `user` (`target_user_id` FK casse sur `team`) | Utiliser `(provider_type: 'user' \| 'team', provider_id)` ou 2 FK optionnelles avec `CHECK` exclusif. |
| 3 | `INSERT` aveugle créant des discussions/paniers `DRAFT` dupliqués à chaque clic | Recherche/upsert idempotent du panier `DRAFT` existant + `ON CONFLICT DO NOTHING` sur les lignes ; activer discussion seulement à la soumission. |
| 4 | `ON DELETE CASCADE` sur comptes détruisant discussions/messages/commandes | Soft-delete (`account_status = 'DELETED'`), anonymisation PII (« Compte supprimé ») + snapshots immuables des paniers. |
| 5 | `catch {}` silencieux bloquant les boutons en état `loading` | Lever `ApiError`/`ClientApiError`, afficher erreur + `Réessayer`, reset `loading` dans `finally`. |
| 6 | Appels API externes répétés sans persistance locale (rate-limit/bannissement) | Lire BDD locale d'abord ; persister toute réponse externe dans `external_api_cache` + tables métier. |
| 7 | `UPDATE` unilatéral sur un devis/panier déjà accepté | Machine à états `basket_changes` : révision appliquée uniquement après validation des **deux parties**. |
| 8 | Appels réseau directs sans gestion hors-ligne (écran blanc/perte saisie) | Cache local persistant + `useNetworkState` + file de mutations idempotentes + `emitEntityChanged`. |
| 9 | Formulaires monolithiques (8–15 champs ouverts en permanence) | Déclencheur contextuel (tag `+ Ajouter`) ouvrant une bulle locale de **1 à 2 champs max**. |
| 10 | Coins droits (`borderRadius: 0`), `#ffffff`/`#000000` purs, zones destructives visibles | Arrondis `12–24px`, tons nuancés ([06_charte_ux_ui.md](./06_charte_ux_ui.md)), zones destructives en accordéon masqué. |
| 11 | `docker compose` codé en dur (casse sur Fedora/Podman) | Auto-détection : `COMPOSE_CMD` → `podman-compose` → `podman compose` → `docker compose` → `docker-compose`. |
| 12 | Bind `./backend:/app` masquant `/app/node_modules` (`tsx: not found`) | Ajouter volume nommé `*_node_modules:/app/node_modules` + valider par `GET /health`. |
| 13 | Inventer/éditer localement des données centrales ou exposer des payloads bruts | Zéro donnée centrale inventée (« information indisponible ») ; normaliser + conserver `(source, external_id)`. |
| 14 | Charger un parent sans hydrater ni persister ses entités enfants | Dispatcher automatiquement les jobs enfants (`dispatchNextJob`), persister relations, servir cache + SWR. |
| 15 | Écrans blancs globaux pendant le chargement / UI illisible pour seniors | Spinners/squelettes locaux, 4 états explicites, texte ≥ 17px, contraste AA, cibles ≥ 48px. |
| 16 | Prérequis système implicites (`podman`/`node` supposés installés) | `ensure-dependencies.sh` détecte et installe les manquants (`dnf`/`apt-get`/`pacman`/`zypper`) puis revérifie. |
| 17 | Script à flags multiples et conteneurs orphelins après `Ctrl-C` | `./start.sh` sans option + `trap cleanup EXIT INT TERM HUP` exécutant `compose down`. |
| 18 | Copier `.env` racine dans `frontend/.env` (fuite secrets serveur) | Filtrer `frontend/.env` sur `^(EXPO_PUBLIC_.*\|PORT)=` uniquement ; `frontend/.env` dans `.gitignore`. |
| 19 | Doc absente, dispersée ou non synchronisée avec le code | Chapitres numérotés `docs/00..08`, source unique par sujet, sync obligatoire en fin de session. |
| 20 | Bind `./harvester:/app:z` exposant symlink hôte `shared-db` sous `crun` | Montages sélectifs (`src`, `package*.json`, `tsconfig.json`, `docker-entrypoint.sh`) + `./backend/src/db:/app/shared-db:ro,z`. |
| 21 | Imbrication > 3 niveaux de cartes (« effet poupée russe ») ou palettes opaques codées en dur | Limiter strictement à **3 niveaux de cartes** + verre empilé unique ([06_charte_ux_ui.md](./06_charte_ux_ui.md)). |
| 22 | Vider une valeur pendant un refresh ou décaler la mise en page à l'apparition d'un spinner (CLS) | Garder l'ancienne valeur (`opacity: 0.6`), micro-spinner `14–16px` adjacent dans un espace réservé (Zero CLS). |
| 23 | Saut d'ancre masqué par un header fixe ou rechargement complet cassant la SPA | Appliquer `scroll-margin-top = H_header + E_respiration`, fil d'Ariane ScrollSpy et transitions SPA sans rupture. |
