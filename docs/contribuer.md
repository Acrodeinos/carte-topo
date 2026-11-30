# Contribuer : règles et pièges

> À lire avant d'écrire du code. **Maj :** 2026-11-30

## 1. Règles

**Code**
- Fichiers de code ≤ 100 lignes (hors tests) ; un fichier, une responsabilité.
- Modules purs et dépendances injectées pour tester sans réseau ni appareil.
- Schéma : `packages/shared-db` + migration SQL ; jamais de copie.
- Nouvelle dépendance seulement si son gain est net. Jamais de code GPL/AGPL copié.

**Robustesse et sécurité**
- Valider côté client **et** côté serveur ; borner listes, tailles et boucles.
- Délai maximal sur tout appel externe ; écritures idempotentes.
- Erreurs typées (`ApiError`, `HttpError`, `AdapterError`, `ClientApiError`) ; `loading` remis à zéro dans `finally`.
- Aucun secret dans `EXPO_PUBLIC_*`, aucune donnée personnelle dans les journaux.

**Cycle**
1. Reproduire → corriger la cause → chercher les autres endroits touchés → test de non-régression.
2. `typecheck`, `lint`, `test` ; voir le comportement dans l'application quand c'est une interface.
3. Un commit par changement (`feat(…)`, `fix(…)`, `ci:`, `refactor(…)`, `docs:`), documentation à jour.

## 2. Pièges connus (à ne pas reproduire)

| # | Piège | Règle |
| :-: | :--- | :--- |
| 1 | Gros fichiers qui mélangent tout | Découper (≤ 100 lignes) |
| 2 | `catch {}` muet laissant un bouton en chargement | Erreur visible, reprise, `finally` |
| 3 | Appels externes répétés sans cache | Lire la base, conserver la réponse |
| 4 | `INSERT` aveugle créant des doublons | `ON CONFLICT`, identifiant fourni par le client |
| 5 | Appels réseau sans mode hors ligne | Enregistrer localement, file rejouable |
| 6 | Écriture refusée **acquittée en silence** | `409` explicite, état `conflict` |
| 7 | Curseur de synchro basé sur l'horloge de l'appareil | Heure serveur (`synced_at`) + départage par `id` |
| 8 | Liste tronquée à la limite, reste oublié | Curseur `next` jusqu'à épuisement (boucle bornée) |
| 9 | Quota vérifié avant écriture asynchrone, dépassé en parallèle | Réserver avant d'attendre |
| 10 | `Number('')` vaut 0 : saisie vide devenue position | Refuser les champs vides |
| 11 | Saisie ambiguë « corrigée » (MGRS inégal) | Refuser |
| 12 | Code partagé par lien symbolique (casse sous Windows) | Workspace npm |
| 13 | Monter tout le dépôt sur `/app` et masquer `node_modules` | Montages sélectifs + volumes nommés |
| 14 | `docker compose` en dur | Détecter Podman et Docker |
| 15 | Montage sans `:z` sous SELinux | Toujours `:z` / `:ro,z` |
| 16 | `.env` serveur copié dans l'application | Filtrer `EXPO_PUBLIC_*` et `PORT` |
| 17 | Dépôt dans OneDrive : Metro et TypeScript échouent, renommages refusés | Travailler hors OneDrive |
| 18 | Clé `undefined` passée à la caméra MapLibre → carte cassée | N'envoyer que les valeurs définies |
| 19 | `.ps1` sans BOM : accents cassés sous PowerShell 5.1 ; `.sh` en CRLF | BOM pour `.ps1`, LF pour `.sh` |
| 20 | URL fournie par un tiers appelée telle quelle (SSRF) | `isPublicHttpsUrl`, y compris après redirection |
| 21 | Documentation qui décrit le souhaité comme existant | Existant ici, projets dans `specs/` |
| 22 | Déplacer des fichiers publiés par GitHub Pages (`docs/ATAK2026/webapp/`) | Vérifier les adresses publiées avant tout déplacement |

## 3. Évaluer une amélioration (« copier et faire mieux »)

1. Diagnostiquer le projet : forces à préserver, défauts.
2. Étudier des projets comparables ; ne retenir que la forte valeur.
3. Classer par $S = \frac{I \times A}{E}$ (impact, alignement, effort, de 1 à 10 ; rejeter si $A < 5$).
4. Adapter à nos conventions, sans code copyleft, sans fonction à faible usage et forte complexité.
5. Livrer une amélioration atomique à la fois.

## 4. Documenter une fonctionnalité

Une page dans `fonctionnalites/` : objectif et portée · comportement · règles et limites · fichiers · tests ·
limites connues. Dense, au présent, avec ce qui n'est **pas** vérifié.
