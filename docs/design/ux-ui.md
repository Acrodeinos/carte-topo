# Interface et ergonomie

> Obligatoire pour tout composant. Mesures détaillées : [white-paper-ui.md](./white-paper-ui.md). **Maj :** 2026-11-30

## 1. Principes

- **Emplacements attendus** (Jakob) : navigation en bas, outils de carte à droite, état en haut.
- **Peu de choix à la fois** (Hick) : une action principale par écran ou carte.
- **Cibles faciles** (Fitts) : 48 × 48 px visés pour les actions, espacées d'au moins 8 px.
- **Saisie progressive** : 1 à 2 champs par bulle ; suppression derrière une confirmation explicite.
- **États explicites** : chargement local, vide, erreur avec reprise, hors ligne. Une donnée affichée
  n'est pas effacée pendant un rafraîchissement.
- **Lisibilité** : contraste AA, jamais d'information portée par la seule couleur, libellés explicites,
  pas d'emoji dans l'interface.

## 2. Jetons (`frontend/src/constants/theme.ts`)

Palette olive/ambre, interface toujours foncée.

| Jetons | Valeurs | Usage |
| :--- | :--- | :--- |
| `bg` · `card` · `control` | `#181B14` · `#20241A` · `#2A2F22` | Fond, cartes, boutons secondaires |
| `stroke` · `handle` | `#3A3F2E` · `#4A4F3C` | Bordures, poignées |
| `text` · `textSoft` · `muted` · `dim` | `#ECE8D8` · `#C9C7B2` · `#A9A893` · `#6B6E5C` | Texte, du principal à l'atténué |
| `accent` · `accentDeep` | `#E4A72B` · `#3A3018` | Sélection, action, réticule |
| `paper` · `gridBlue` | `#F1EAD6` · `#1F4E7A` | Sous les tuiles, carroyage |
| `danger` · `success` | `#FF8F7A` · `#B5CF8A` | Erreur, confirmation |

- Superpositions de carte : grille `#1F4E7A`, traces `#D9480F` (`components/map/overlay-style.ts`).
- Polices (`constants/fonts.ts`) : `body()` Barlow, `condensed()` Barlow Condensed, `mono()` IBM Plex Mono.
- Mise en page : `top 58`, marge 12, barre d'onglets 92, outils à 196, rayons 8 à 22.

## 3. Composants à réutiliser

| Besoin | Composant |
| :--- | :--- |
| Écran sans carte | `settings/screen-frame`, `settings/section` (`Section`, `Row`, `Note`) |
| Boutons | `ui/buttons` : `PrimaryButton`, `SecondaryButton`, `MapIconButton`, `TagButton` |
| Choix | `ui/controls` : `TopoToggle`, `SegmentedBar`, `OutlineChip` |
| Libellés | `ui/labels` ; icônes `ui/icon` |

Aucune couleur ni police en dur dans un écran. Pas plus de trois niveaux de cartes imbriquées.

## 4. Dette connue

L'écran « État du système » garde les composants de l'ancien socle (`glass-surface`, `location-card`,
`async-section`, `themed-text`).
