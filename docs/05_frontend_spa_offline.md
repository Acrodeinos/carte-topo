# 05 — Frontend Universel (Expo Router), SPA, Offline & SEO

> **Chapitre 5** | **Statut :** Socle `[IMPL]` + SPA/Offline/SEO `[SPEC]` | **Maj :** 2026-11-29
> **Voir aussi :** [06_charte_ux_ui.md](./06_charte_ux_ui.md) (tokens, verre empilé, cartes ≤ 3 niveaux) · [03_backend_db_modele.md](./03_backend_db_modele.md) (API)

## 1. Compatibilité universelle & Configuration API `[IMPL]`

- **1 codebase → 3 cibles :** Web (SPA sans rupture / static / SSR via React Native Web), Android natif, iOS natif (Expo 57 + Expo Router 57 + React Native 0.86).
- **Paradigme SPA sans rupture :** conserver en-tête, navigation et fil d'Ariane intacts entre les transitions ; ne muter que les zones concernées (zéro rechargement complet).
- **Résolution API (`frontend/src/lib/config.ts`) :** `resolveApiBaseUrl()` lit `EXPO_PUBLIC_API_URL` (défaut `http://localhost:3000`). Sur Android (`Platform.OS === 'android'`), réécrit `localhost`/`127.0.0.1` en `10.0.2.2`.
- **Client HTTP (`frontend/src/lib/api.ts`) :** `requestJson<T>()` avec `AbortController`, timeout 8 s, annulation externe, `ClientApiError(status, code, message)`. Fonctions : `fetchHealth`, `fetchLocations` (clamp `1..200`), `triggerHarvest`.

## 2. Routes & Modules actuels `[IMPL]`

| Chemin (`frontend/src/`) | Rôle |
| :--- | :--- |
| `app/_layout.tsx`, `index.tsx`, `explore.tsx` | Layout + `AppTabs`, Accueil (`/health` + `LocationCard`), Explorer (recherche + `+ Collecter` → `HarvestBubble`). |
| `hooks/use-locations.ts` | `useStackOverview(limit)` : santé + locations, annulation au démontage et reset `loading` dans `finally`. |
| `components/glass-surface.tsx` | Surface vitrée bleu clair arrondie (`Radius.card = 20`), `backdropFilter: blur(12px)` Web + repli opaque natif. |
| `components/async-section.tsx` | Enveloppe unifiée `loading` / `error` (+ `Réessayer`) / `empty` / `success` (préserve les données visibles lors d'un refresh). |
| `components/location-card.tsx`, `harvest-bubble.tsx` | Carte d'entité normalisée (WGS 84, distance) ; bulle contextuelle (1 champ) vers `POST /api/harvest/example`. |

### Application Carte Topo `[IMPL]` (non compilée sur le poste de dev : Node absent)
| Chemin (`frontend/src/`) | Rôle |
| :--- | :--- |
| `app/index.tsx` | **Carte** IGN plein écran (MapLibre natif / `maplibre-gl` Web), France + Corse, pincer 2 doigts, réticule, coordonnées MGRS/UTM/WGS84/L93, recherche (MGRS hors ligne + géocodeur IGN), pin = poser des repères légendés, « Ma position » (autorisation demandée au 1er appui) |
| `app/layers.tsx` | **Calques** : couches IGN (ortho > LiDAR > cadastre > plan, + courbes), opacité, coordonnées, azimuts (°/millièmes), nord de référence (vrai/grille/magnétique + déclinaison) |
| `app/settings.tsx` | **Réglages** : repères sauvegardés (toucher = aller au repère), affichage, synchro, lien `status`, sources |
| `app/status.tsx` | Ancien accueil (santé API/DB/Redis + locations) |
| `state/*`, `lib/geo/*`, `lib/ign-*.ts`, `lib/markers-api.ts`, `lib/storage.ts` | Voir `state/README.md` et `lib/geo/README.md` |

- **Offline :** repères en `AsyncStorage` + file de mutations idempotentes (PUT/DELETE par UUID) rejouée à la reconnexion ; bandeau `SyncBadge`. Tuiles : cache MapLibre ; packs hors ligne `[SPEC]`.
- **Dépendances ajoutées :** `@maplibre/maplibre-react-native`, `maplibre-gl`, `@react-native-async-storage/async-storage`, `expo-location` → lancer `npx expo install --fix` puis une build de dev (`npx expo run:ios|android` ou EAS) ; Expo Go ne charge pas MapLibre.

## 3. Architecture Cible : Routes, Composants & Navigation Ancrée `[SPEC]`

### Arborescence cible (`frontend/src/app/`)
```text
app/
├── _layout.tsx               # Providers (thème, réseau, cache local, barre fil d'Ariane fixe)
├── (tabs)/{index,search,account}.tsx
├── entity/[type]/[slug].tsx  # Détail d'entité (URL sémantique)
└── discussion/[id].tsx       # Discussion & panier lié
```

### Modules réutilisables cibles
- **Implémentés :** `GlassSurface`, `AsyncSection`, `LocationCard`, `HarvestBubble`.
- **À créer :** `EntityCard`, `EntityHeader`, `RelationList` (enfants + complétude), `InlineSpinner` (`14–16px`), `ErrorState`, `ActionTag`, `ProgressiveForm`, `BreadcrumbScrollSpy`.

### Navigation SPA par Ancres & Fil d'Ariane Dynamique (`[SPEC]`)
1. **Ancres structurelles :** chaque Carte Niveau 1 (et majeures Niveau 2) porte une ancre sémantique unique (`id="section-livraison"`).
2. **ScrollSpy bidirectionnel :** barre supérieure fixe translucide aux bords arrondis mettant en surbrillance la section visible (ex. `Catalogue > Configuration > [Options] > Récapitulatif`).
3. **Téléportation verticale fluide :** clic sur segment → `scroll-behavior: smooth` à la hauteur exacte de l'ancre.
4. **Compensation d'en-tête fixe :** chaque conteneur ancré définit $\text{scroll-margin-top} = H_{\text{header}} + E_{\text{respiration}}$ (ex. `64px + 20px = 84px`).
5. **Feedback d'arrivée :** bref renforcement de la bordure spéculaire de la carte cible qui s'estompe sur `800ms`.

## 4. Chorégraphie Asynchrone, Zero CLS & Mode Hors-Ligne `[SPEC]`

### Contrat d'états visuels & Stabilité de mise en page
| État | Comportement UI obligatoire |
| :--- | :--- |
| `loading` (création) | **Skeleton screen** aux dimensions exactes, même palier de verre empilé + `--radius-standard`, pulsation lente (zéro écran blanc). |
| `loading` (refresh) | **Micro-spinner en ligne (`14–16px`)** directement adjacent à la valeur (`149,00 € [⟳]`), ancienne valeur préservée à `opacity: 0.6`, **espace réservé (Zero CLS)**. |
| `partial` | Données parentes affichées + micro-spinner local sur les enfants en cours d'hydratation. |
| `success` | Données complètes réordonnées selon le contexte métier (jamais payload brut). |
| `empty` / `error` | Message explicite (« information indisponible ») ou erreur + `Réessayer` **sans effacer** l'existant. |
| `offline` | Bandeau discret « hors-ligne » + service depuis le cache local persistant. |

> **Invariants :** reset `loading` dans `finally` ; annuler les requêtes au démontage (`AbortController`).

### 4 couches de données client (`[SPEC]`)
1. **État serveur** (source de vérité) → 2. **Cache local persistant** (`AsyncStorage` / `services/local-cache.ts`, sans secrets en clair) → 3. **Cache mémoire** (déduplication, rendu immédiat) → 4. **File offline** (`useNetworkState` + `useOfflineQueue`) : mutations idempotentes rejouées à la reconnexion (backoff + plafond), conflits = version serveur conservée + proposition locale + log, invalidation via `emitEntityChanged`.

## 5. SEO, URLs & Performance Appareils Modestes `[SPEC]`

- **SEO :** URLs sémantiques (`/entity/place/<slug>`, `/u/<slug>`), balises `og:*`, Schema.org JSON-LD (`Person`, `Organization`, `Service`), `GET /api/sitemap.xml` dynamique.
- **Performance :** listes virtualisées > 50 éléments, lazy-loading images/sections secondaires, animations limitées à `opacity`/`transform`, jamais de `backdrop-filter` animé ni sur toute une liste virtualisée.
