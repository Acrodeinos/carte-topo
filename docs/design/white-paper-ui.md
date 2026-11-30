# White paper — Interface « Carte topo militaire — iPhone »

Spécification de reproduction au pixel près de la maquette (canvas Design, 7 planches, 2026-11-21).
Destinataire : l'agent de développement. Cible : l'app SwiftUI `CarteTopo/` (et la web app `webapp/` qui suit la même charte).

> **Dans ce dépôt :** l'application active est `frontend/` (Expo), qui applique cette charte (voir [ux-ui.md](./ux-ui.md)).
> Les chemins Swift cités désignent le prototype archivé `archive/ATAK2026/CarteTopo/`.

> **Règle d'or.** Toutes les mesures ci-dessous sont en **points iOS** (= px CSS de la maquette, canevas 390 × 844, iPhone 14/15). Toute couleur passe par `Theme.*`, toute police par `AppFont.*`, tout composant listé en §4 est réutilisé — **jamais de valeur hexadécimale ni de `Font.system` en dur dans un écran**.

---

## 1. Vue d'ensemble

| # | Planche (maquette) | Fichier maquette | Fichier Swift | Fond |
|---|---|---|---|---|
| 1 | Vue France & hors ligne | `France.dc.html` | `Screens/OfflineScreen.swift` | `Theme.bg` uni |
| 2 | Carte détaillée 1:5 000 (écran d'entrée) | `Main.dc.html` | `Screens/MapScreen.swift` | carte plein écran |
| 3 | Calques superposés | `Layers.dc.html` | `Screens/LayersSheet.swift` | carte + feuille |
| 4 | Fiche point & coordonnées | `Point.dc.html` | `Screens/PointSheet.swift` | carte + feuille |
| 5 | Analyse terrain LiDAR | `Terrain.dc.html` | `Screens/TerrainScreen.swift` | relief LiDAR plein écran |
| 6 | Imprimer & exporter | `Export.dc.html` | `Screens/ExportScreen.swift` | carte + masque + feuille |
| — | Composant fond de carte | `TopoMap.dc.html` | `Map/TopoMapView.swift` + `Map/IGNLayers.swift` + `Map/MGRSGrid.swift` | `Theme.paper` |

Format : iPhone portrait, 390 × 844, coins d'écran 44. Barre d'état iOS réelle (pas de fausse barre) : le contenu commence à **y = 58** (sous la Dynamic Island) sur tous les écrans, sauf Export (y = 54).

Langue de l'interface : **français**. Libellés de navigation, boutons et étiquettes en **MAJUSCULES** (Barlow Condensed) ; données et coordonnées en IBM Plex Mono.

---

## 2. Tokens de design

### 2.1 Couleurs (mode jour → `Theme`)

| Token `Theme` | Hex | Opacité | Usage |
|---|---|---|---|
| `bg` | `#181B14` | 1 | fond d'écran, tab bar, feuilles opaques, texte sur bouton ambre |
| `panel` | `#181B14` | **0.94** | panneaux flottants sur la carte (recherche, boutons carte, échelle) |
| `sheet` | `#181B14` | **0.97** | feuille Calques (laisse deviner la carte) |
| `card` | `#20241A` | 1 | cartes, cellules, fond des contrôles segmentés |
| `control` | `#2A2F22` | 1 | boutons secondaires (GRID, fermer, +), pastilles, séparateurs de listes |
| `stroke` | `#3A3F2E` | 1 | toutes les bordures 1 pt, piste de toggle off, fond barre de progression |
| `handle` | `#4A4F3C` | 1 | poignée des feuilles, bord des pastilles de couleur, case à cocher off |
| `text` | `#ECE8D8` | 1 | texte principal |
| `textSecondary` | `#C9C7B2` | 1 | texte des segments non sélectionnés, icône loupe |
| `muted` | `#A9A893` | 1 | libellés de section, sous-titres, onglets inactifs, placeholder |
| `dim` | `#6B6E5C` | 1 | moitié sud de la flèche nord, valeur « off » |
| `accent` | `#E4A72B` | 1 | ambre : sélection, valeurs clés, CTA, réticule, tracés |
| (hover lien) | `#F2C35E` | 1 | web uniquement (`a:hover`) |
| `accentDeep` | `#3A3018` | 1 | fond d'une puce sélectionnée, fond d'icône « téléchargé » |
| `paper` | `#F1EAD6` | 1 | fond sous les tuiles de carte |
| (fond carte France) | `#EDE5CF` | 1 | cadre de la carte de France (écran 1) |
| `gridBlue` | `#1F4E7A` | 0.7 (lignes) | carroyage MGRS et étiquettes de grille |
| `mask` | `#0C0E0A` | **0.55** | assombrissement hors cadre d'impression (écran 6) |
| (halo) | `#1F1D1A` | 0.35 | halo sombre du réticule |
| (fond Terrain) | `#2B2A22` | 1 | fond sous l'image LiDAR |
| (contour France) | `#B97E0D` | 1 | contour des zones sur la carte de France |
| (attribution) | `#333333` sur blanc 0.85 | — | mention © IGN |

Mode nuit : déjà géré par `Theme.night` (noir/rouge). Ne pas ajouter de couleur hors `Theme` pour qu'elle bascule aussi.

### 2.2 Typographie (→ `AppFont`)

Trois familles (Google Fonts : Barlow 400/500/600, Barlow Condensed 600/700, IBM Plex Mono 400/500 ; embarquées via `scripts/fetch-fonts.*`).

| Rôle | Famille / graisse | Taille | Interlettrage | `AppFont` |
|---|---|---|---|---|
| Titre d'écran (France) | Condensed 700 | 34, line-height 1 | 0.5 | `condensed(34)` |
| Titre de feuille (Calques) | Condensed 700 | 28 | 0.5 | `condensed(28)` |
| Titre de fiche (Point) | Condensed 700 | 26, lh 1.1 | 0 | `condensed(26)` |
| Titre de barre (Export) | Condensed 700 | 22 | 1 | `condensed(22)` |
| Titre de barre (Terrain) / sous-titre profil | Condensed 700 | 18 | 1 / 0.5 | `condensed(18)` |
| Bouton CTA plein | Condensed 700 | 16 | 1 | `PrimaryButton` |
| Barre « MESURE » | Condensed 700 | 15 | 1 | `condensed(15)` |
| Bouton OUVRIR / onglets Export | Condensed 700 | 14 | 0.8 | `condensed(14)` |
| Tuile d'action, bouton GRID (13) | Condensed 700 | 13 | 0.8 / 1 | `condensed(13)` |
| Libellé `dt` (MGRS, UTM…) | Condensed 600 | 13 | 0.8 | `condensed(13, .semibold)` |
| Segments Terrain | Condensed 600 | 13 | 0.5 | `condensed(13, .semibold)` |
| Libellés OPACITÉ / FORMAT / ÉCHELLE | Condensed 600 | 12 | 0.6 | `condensed(12, .semibold)` |
| Libellé de repère sur carte | Condensed 600 | 12 | 0.4 | `condensed(12, .semibold)` |
| Onglets tab bar | Condensed 600 | 11.5 | 0.6 | `condensed(11.5, .semibold)` |
| Libellé de `StatCell` | Condensed 600 | 11 | 0 | `condensed(11, .semibold)` |
| « N » de la flèche nord | Condensed 700 | 10 | 0 | `condensed(10)` |
| Corps : champ de recherche | Barlow 400 | 16 | 0 | `body(16)` |
| Nom de zone hors ligne | Barlow 600 | 16 | 0 | `body(16, .semibold)` |
| Nom de calque | Barlow 600 | 15 | 0 | `body(15, .semibold)` |
| Nom de surcouche | Barlow 500 | 15 | 0 | `body(15, .medium)` |
| Nom d'appareil | Barlow 600 | 14 | 0 | `body(14, .semibold)` |
| Option d'impression | Barlow 400 | 12.5 | 0 | `CheckChip` |
| Altitude (fiche) | Plex Mono 500 | 20 | 0 | `mono(20, .medium)` |
| Coordonnées `dd`, valeur `StatCell` | Plex Mono 400 | 13 | 0 | `mono(13)` |
| Barre MGRS, Δ alt, chips Format | Plex Mono 400 | 12 | 0 | `mono(12)` |
| Segments coordonnées, chip échelle | Plex Mono 400 | 11.5 | 0 | `mono(11.5)` |
| Libellé de section (MAJ) | Plex Mono 400 | 11 | **1** | `SectionLabel` |
| Sous-titres, pastilles, statut | Plex Mono 400 | 11 / 10.5 | 0 | `mono(11)` / `mono(10.5)` |
| Graduations d'échelle, source | Plex Mono 400 | 10 | 0 | `mono(10)` |
| Axe du profil | Plex Mono 400 | 9 | 0 | `mono(9)` |
| Attribution © IGN, étiquettes de grille | Plex Mono 400 | 8.5 | 0 | `Attribution` |

### 2.3 Rayons, bordures, espacements

| Élément | Rayon | Bordure |
|---|---|---|
| Barre de recherche | 14 | 1 `stroke` |
| Panneaux carte, boutons carte 48, barres MGRS / MESURE, tuiles d'action, CTA, cartes zone | 12 (zones : 14) | 1 `stroke` (CTA : aucune) |
| Bloc échelle, contrôles segmentés (conteneur), bouton OUVRIR | 10 | aucune |
| Segments internes, chips, cases d'options, cellules stat | 8 | 1 `stroke` / `accent` selon état |
| Pastilles d'info, pastille de couleur calque | 6 | — / 1 `handle` |
| Feuilles inférieures | **22 en haut seulement** | 1 `stroke` en haut |
| Carte de France | 18 | 1 `stroke` |
| Bouton « Ma position », bouton fermer | cercle (24 / 22) | aucune |
| Poignée | 40 × 5, rayon 3 | — |

Marges : **12** pour tout élément flottant sur la carte, **16** de padding horizontal dans les feuilles. Écarts usuels : 8 entre panneaux empilés, 4 dans les contrôles segmentés, 6 entre chips, 10–14 entre blocs de feuille. Cibles tactiles ≥ 44.

### 2.4 Icônes

Icônes **trait** (stroke), viewBox 24, `stroke-linecap/linejoin: round`, épaisseur 1.8 (tab bar, boutons carte) ou 2 (le reste). Jamais d'emoji. En SwiftUI, utiliser le SF Symbol le plus proche ou un `Shape` ; les tracés SVG d'origine sont donnés en annexe A pour fidélité exacte.

---

## 3. Structure commune

### 3.1 Tab bar (écrans 1, 2, 5, 6)

- Hauteur **92**, ancrée en bas, fond `bg` opaque, bordure haute 1 `stroke`.
- Padding : 8 haut, 4 côtés, **30 bas** (zone home indicator).
- Grille 5 colonnes égales, gap 2. Chaque onglet : icône 22 au-dessus, écart 3, libellé `condensed(11.5, .semibold)` tracking 0.6.
- Couleur : actif `accent`, inactif `muted`. Pas de fond ni pastille sur l'onglet actif.

| Ordre | Libellé | Icône | Destination |
|---|---|---|---|
| 1 | CARTE | carte pliée (3 panneaux) | écran 2 |
| 2 | TERRAIN | montagne double pic | écran 5 |
| 3 | EXPORT | imprimante | écran 6 |
| 4 | HORS LIGNE | flèche bas sur trait | écran 1 |
| 5 | CALQUES | losanges empilés | écran 3 (feuille) |

Les écrans 3 (Calques) et 4 (Point) **masquent** la tab bar : ce sont des feuilles modales plein bas.

### 3.2 Feuille inférieure (`BottomSheet`)

Coins 22/22/0/0, bordure haute `stroke`, poignée `SheetHandle` (40 × 5, `handle`) centrée à 8 du haut. Padding horizontal 16, bas 26 (12 quand la tab bar reste visible).

| Écran | Bord haut de la feuille | Bas | Fond |
|---|---|---|---|
| 3 Calques | y = 236 | 0 (écran) | `sheet` (0.97) |
| 4 Point | y = 446 | 0 | `bg` |
| 5 Terrain | y = 586 | 92 (au-dessus de la tab bar) | `bg` |
| 6 Export | y = 440 | 92 | `bg` |

### 3.3 Fond de carte (`TopoMap`)

Pile de couches de bas en haut, toutes plein écran :

1. Fond `paper` #F1EAD6.
2. **Plan IGN v2** — opacité par défaut 100 %.
3. **Relief LiDAR HD (MNS ombré)** — `multiply`, opacité par défaut 35 %.
4. **Cadastre PCI** — opacité par défaut 70 % (masqué si 0).
5. **Grille MGRS / UTM** (option) — lignes 1 pt `gridBlue` opacité 0.7, maille 100 m (≈ 125 pt à 1:5 000), légèrement tournées (convergence des méridiens ~1,2°). Étiquettes en marge : rectangle 30 × 12, rayon 2, fond `gridBlue`, texte blanc `mono(8.5)` centré. Abscisses (7770, 7780, 7790) le long d'une ligne à y ≈ 168 ; ordonnées (2580 … 2620) collées au bord gauche (x = 4).
6. Attribution « © IGN · Plan IGN v2 · LiDAR HD · PCI 06/2026 » : `Attribution`, à 6 du bord droit, **96 du bas** (juste au-dessus de la tab bar).

Préréglages par écran :

| Écran | Plan | LiDAR | Cadastre | Grille |
|---|---|---|---|---|
| 2 Carte | 100 | 35 | 70 | oui |
| 3 Calques | état des réglages | | | |
| 4 Point | 100 | 25 | 90 | non |
| 6 Export | 100 | 35 | 40 | oui |

Lieu de démonstration : centre de Colmar (Collégiale Saint-Martin, la Lauch, Koïfhus).

---

## 4. Composants (existants dans `Design/Components.swift`)

| Composant | Spéc maquette | Points de vigilance |
|---|---|---|
| `panel()` | fond `panel`, bord 1 `stroke`, rayon 12 par défaut | rayon 14 pour la recherche, 10 pour l'échelle |
| `BottomSheet` / `SheetHandle` | §3.2 | fond variable (`sheet` pour Calques) |
| `SectionLabel` | `mono(11)`, tracking 1, `muted`, MAJUSCULES | texte toujours en capitales |
| `MapIconButton` | 48 × 48, icône 22 `text`, `panel()` | |
| `PrimaryButton` | h 46 (44 pour EXPORTER LA ZONE), rayon 12, `accent`, texte `bg` `condensed(16)` tracking 1 | |
| `ActionTile` | h 52, rayon 12, icône 18 + écart 2 + libellé `condensed(13)` tracking 0.8 ; primaire = `accent`/`bg`, secondaire = `card` + bord `stroke` | |
| `TopoToggle` | piste 52 × 32 rayon 16 ; on `accent`, off `stroke` ; bouton 26 à 3 du bord ; bouton on `bg`, off `muted` | animation 0.18 s |
| `SegmentedBar` | conteneur `card` rayon 10 padding 4 gap 4 ; segment rayon 8 ; sélection fond `accent` texte `bg`, sinon transparent `textSecondary` | variante sur carte : fond `panel` + bord `stroke` rayon 12 (Terrain) |
| `OutlineChip` | h 32 rayon 8 ; on : fond `accentDeep`, bord + texte `accent` ; off : fond `card`, bord `stroke`, texte `textSecondary` | |
| `CheckChip` | h 34 rayon 8 fond `card` ; case 14 rayon 3 bord 2 ; on : case pleine `accent` + bord de puce `accent` ; off : `handle` | `round: true` → radio 16 rayon 8 (appareils) |
| `InfoPill` | `mono(11)`, padding 4 × 8, rayon 6, fond `control` | |
| `StatCell` | padding 6 × 8, rayon 8, `card` ; libellé `condensed(11,.semibold)` `muted`, valeur `mono(13)` | `accent` pour D+ |
| `NorthGlyph` | triangle 18 × 22 : nord `accent`, sud `dim` + « N » | |
| `Crosshair` | 56 × 56, cercle r 14 + 4 branches (2→16, 40→54), halo 4 pt #1F1D1A 0.35 puis trait 2 `accent`, point central r 1.8 | non interactif |
| `Attribution` | §3.3 | |

Ne créer un nouveau composant que si aucun de ceux-ci ne convient ; l'ajouter alors dans `Components.swift`, pas dans l'écran.

---

## 5. Écrans

Coordonnées : `x, y` = coin haut-gauche dans le canevas 390 × 844 ; `L/R/T/B` = distance aux bords.

### 5.1 Écran 2 — Carte détaillée (écran d'entrée)

**Pile** : `TopoMap` plein écran → overlays → tab bar (onglet CARTE actif).

1. **Bloc haut** (L 12, R 12, T 58, colonne gap 8)
   - **Barre de recherche** : h 48, `panel(radius: 14)`, padding 14 gauche / 6 droite, gap 8.
     - Loupe 18, trait 2 `textSecondary`.
     - `TextField` (type recherche) `body(16)` `text`, placeholder « Lieu, adresse ou coordonnées MGRS » en `muted`, label accessible « Rechercher ».
     - Bouton **GRID** 44 × 40, rayon 10, fond `control`, texte `accent` `condensed(13)` tracking 1 ; a11y « Saisir des coordonnées ».
   - **Barre de coordonnées** : `panel()`, padding 8 × 12, `mono(12)`, espace entre.
     - Gauche : « MGRS » `muted` + « 32U LU 77769 25994 » `text`.
     - Droite : altitude « 189 m » `accent`.
     - Toucher = cycle MGRS → UTM → WGS84 → Lambert 93.
2. **Colonne de boutons** (R 12, T 196, gap 8) — trois `MapIconButton` 48 :
   1. Calques (losanges) → ouvre écran 3.
   2. Nord : `NorthGlyph` (triangle + N) → remet la carte au nord.
   3. Règle (rectangle tourné −35° + 3 graduations) → mode mesure / écran 4.
3. **Réticule** `Crosshair` centré en (195, 422) (cadre 167, 394, 56 × 56).
4. **Ma position** : cercle 48 plein `accent`, icône cible 22 trait 2 couleur `bg` ; R 12, **B 112**.
5. **Échelle** (L 12, B 116) : `panel(radius: 10)`, padding 8 × 10, colonne gap 4.
   - Barre bicolore : 62 × 6 plein `text` + 63 × 6 fond `bg` bordé 1 `text` (total 125 = 100 m).
   - Graduations « 0 · 50 · 100 m » `mono(10)` `textSecondary`, réparties sur 125.
   - « 1:5 000 · grille 100 m » `mono(11)` `accent`.
6. Tab bar.

### 5.2 Écran 1 — Vue France & hors ligne

Fond `bg` uni (pas de carte plein écran). Tab bar avec HORS LIGNE actif.

1. **En-tête** (L/R 16, T 58, aligné en bas, espace entre)
   - Surtitre « FRANCE MÉTROPOLITAINE » `mono(11)` tracking 1 `muted`, écart 2.
   - Titre « Cartes hors ligne » `condensed(34)` lh 1 tracking 0.5.
   - Bouton **+** 44 × 44, rayon 12, fond `control`, bord `stroke`, icône + 20 trait 2 `accent` ; a11y « Ajouter une zone ».
2. **Carte de France** (L/R 12, T 124, h 372) : fond #EDE5CF, rayon 18, bord `stroke`, contenu rogné.
   - Image Plan IGN France, `aspectFill`.
   - Zone **téléchargée** (Alsace) : rectangle rempli `accent` 0.35, contour #B97E0D 3 (unités du viewBox 709 × 701).
   - Zone **en cours** (Île-de-France) : contour #B97E0D 3 en tirets 8/6, sans remplissage.
   - Point Colmar : cercle r 8 fond `bg` bord `accent` 4 ; étiquette « Colmar » fond `bg` rayon 5, `condensed` 700 `text`, à gauche du point.
   - Attribution « © IGN · Plan IGN v2 » `mono(9)` à 8 / 6 du coin bas-gauche.
3. **Sélecteur d'échelle** (L/R 12, T 506, gap 6) : 4 `OutlineChip` h 34, `mono(11)` : 1:250k · 1:100k · **1:25k (sélectionné)** · 1:5k bâti.
4. **Liste des zones** (L/R 12, T 554, gap 8) — cartes `card`, bord `stroke`, rayon 14, padding 12 :
   - **Zone téléchargée** : rangée gap 12 → icône 40 × 40 rayon 10 fond `accentDeep` avec coche 20 `accent` ; texte « Alsace — Haut-Rhin » `body(16,.semibold)` + « 1:25k → 1:5k · bâti, relief, MGRS » `mono(11)` `muted` ; bouton **OUVRIR** h 36 padding 0 × 14 rayon 10 fond `accent` texte `bg` `condensed(14)` tracking 0.8 → écran 2.
   - **Zone en cours** : « Île-de-France » `body(16,.semibold)` à gauche, « Téléchargement… » `mono(11)` `accent` à droite ; dessous barre 6 rayon 3, piste `stroke`, remplissage `accent` (62 % en maquette = progression réelle).

### 5.3 Écran 3 — Calques (feuille)

`TopoMap` reflétant l'état en direct derrière ; pas de tab bar. Feuille `sheet` 0.97 à partir de y 236, padding 8/16/26, colonne gap 14.

1. Poignée.
2. En-tête : « Calques » `condensed(28)` tracking 0.5 ; bouton fermer cercle 44 fond `control`, croix 18 trait 2 `text`, a11y « Fermer ».
3. **Couches superposées** — `SectionLabel` « COUCHES SUPERPOSÉES · DU HAUT VERS LE BAS », puis une carte par couche (gap 6) : fond `card`, bord `stroke`, rayon 12, padding 10 × 12, colonne gap 4.
   - Ligne 1 (gap 10) : pastille 28 rayon 6 bord 1 `handle` (couleur de la couche) · nom `body(15,.semibold)` + source `mono(10.5)` `muted` · `TopoToggle`.
   - Ligne 2 (gap 10) : « OPACITÉ » `condensed(12,.semibold)` tracking 0.6 `muted` · curseur 0–100 pas 5, h 28, teinte `accent` · valeur largeur 40 alignée à droite `mono(12)` : « 70 % » en `accent`, ou « off » en `dim` si désactivée.
   - Bouger le curseur réactive la couche.

   | Ordre | Nom | Source | Pastille | Défaut |
   |---|---|---|---|---|
   | 1 | Cadastre | IGN Parcellaire Express · 01/06/2026 | #FFFFFF | on, 70 % |
   | 2 | Relief LiDAR HD | IGN · modèle de surface, ombrage | #8E8A7E | on, 35 % |
   | 3 | Plan IGN v2 | IGN · rues, bâti, hydrographie | #F2E6C9 | on, 100 % |

   (Le code ajoute Orthophoto et Courbes de niveau sur le même gabarit.)
4. **Surcouches** — `SectionLabel` « SURCOUCHES », lignes min-h 46 séparées par 1 `control`, nom `body(15,.medium)` + sous-titre `mono(10.5)` `muted` + `TopoToggle` :
   - Grille MGRS / UTM — « carroyage 100 m · étiquettes en marge » (on).
   - Repères terrain — « clochers, ponts, points d'eau, zones dégagées » (on).
5. **Coordonnées** — `SectionLabel` « COORDONNÉES » + `SegmentedBar` 4 segments h 34 `mono(11.5)` : MGRS (défaut) · UTM · WGS84 · Lambert 93.

### 5.4 Écran 4 — Fiche point & mesure

`TopoMap` (100/25/90, sans grille). Pas de tab bar.

1. **Tracés sur carte** :
   - Parcelle sélectionnée : polygone rempli `accent` 0.28, halo `bg` 5 pt opacité 0.35, contour `accent` 2.5, jointures arrondies.
   - Ligne de mesure de (300, 420) [position] à (124, 167) [cible] : halo `bg` 5 pt 0.35, puis `accent` 2.5 en tirets 7/5.
   - Point de départ : disque r 14 `accent` 0.25 + disque r 7 `accent` bord `bg` 2.5.
   - Étiquette de mesure (x 196, y 282) : « 249 m · 325° · 5772 mil » `mono(11)` `text`, fond `bg`, bord 1 `accent`, rayon 8, padding 4 × 8. (Millièmes OTAN, 6400.)
2. **Barre haute** (L/R 12, T 58, gap 8) : bouton retour 48 `panel()` chevron gauche 20 (a11y « Retour à la carte ») + barre h 48 `panel()` padding 0 × 14 : « MESURE » `condensed(15)` tracking 1 à gauche, « Δ alt +4 m » `mono(12)` `accent` à droite.
3. **Feuille** (`bg`, y 446, padding 8/16/26, gap 10) :
   - En-tête (espace entre, gap 12) : à gauche surtitre « PARCELLE · SECTION TY · N° 0041 » `mono(11)` tracking 1 `muted` + titre « Collégiale Saint-Martin » `condensed(26)` lh 1.1 ; à droite « ALTITUDE » `mono(11)` `muted` + « 193 m » `mono(20,.medium)` `accent`, alignés à droite.
   - Pastilles (`InfoPill`, gap 6, retour à la ligne) : « Contenance 2 186 m² » · « Colmar · INSEE 68066 » · « Feuille 1 ».
   - **Tableau de coordonnées** : grille 2 colonnes (92 | reste), bord haut 1 `control`, chaque cellule padding 7 vertical + bord bas 1 `control`. `dt` `condensed(13,.semibold)` tracking 0.8 `muted` ; `dd` `mono(13)` `text`. Toucher une ligne = copier.

     | dt | dd |
     |---|---|
     | MGRS | 32U LU 77713 26200 |
     | UTM | 32U 377714 E 5326200 N |
     | WGS84 | 48.07734° N · 7.35820° E |
     | LAMBERT 93 | X 1 024 393 · Y 6 784 173 |

   - Source : « Source : IGN Parcellaire Express (PCI), édition du 01/06/2026 · RGE ALTI » `mono(10)` `muted`.
   - 3 `ActionTile` (grille 3 colonnes, gap 8) : **CAP AZIMUT** (primaire, icône flèche de navigation), **ENREGISTRER** (marque-page), **PARTAGER** (partage, flèche haut).

### 5.5 Écran 5 — Analyse terrain LiDAR

Fond #2B2A22 + image **LiDAR HD MNS** plein écran (pas de `TopoMap`). Tab bar TERRAIN actif.

1. **Tracé** : ligne (300, 420) → (124, 167), halo `bg` 6 pt 0.45 + `accent` 3 plein (pas de tirets) ; curseur de profil au milieu (212, 293) r 5 fond `bg` bord `text` 2 ; point de départ comme l'écran 4 (halo 0.3).
2. **Repères terrain** : carré 22 rayon 4 fond `bg` bord 2 `accent`, pictogramme 14 trait 2.4 `accent`. Étiquette à 26 du marqueur (à droite ou à gauche selon la place) : fond `bg` 0.9, rayon 4, padding 2 × 6, `condensed(12,.semibold)` tracking 0.4 `text`.

   | Repère | Pictogramme | Position marqueur | Étiquette |
   |---|---|---|---|
   | Clocher · Collégiale | clocher à croix | (111, 155) | à droite |
   | Koïfhus | maison | (177, 377) | à gauche |
   | Zone dégagée | carré barré en X | (334, 279) | à gauche |
   | Lauch · point d'eau | goutte | (289, 551) | à gauche |

3. Attribution « © IGN · LiDAR HD (MNS) » R 6, **T 196**.
4. **Bloc haut** (L/R 12, T 58, gap 8) :
   - Barre h 48 `panel(radius: 14)` padding 14/6 : « ANALYSE TERRAIN » `condensed(18)` tracking 1 ; pastille « LiDAR HD · 0,5 m » (`InfoPill` couleur `accent`).
   - Sélecteur d'outil : `SegmentedBar` sur fond `panel` + bord `stroke` rayon 12, segments h 36 `condensed(13,.semibold)` tracking 0.5 : **Profil** (défaut) · Ligne de vue · Pente · Repères.
5. **Feuille** (y 586 → au-dessus de la tab bar, padding 8/16/12, gap 8) — contenu de l'outil Profil :
   - Ligne : « Profil → Collégiale » `condensed(18)` tracking 0.5 · « 249 m · 325° » `mono(11)` `muted` (alignés sur la ligne de base).
   - **Graphe** 358 × 92 : marge gauche 32 pour l'axe (194, 192, 190 en `mono(9)` `muted`) ; 4 lignes horizontales `stroke` 1 aux y 0 / 30.7 / 61.3 / 92 ; aire `accent` 0.18 sous la courbe ; courbe `accent` 2 ; curseur r 4 fond `bg` bord `text` 2. Déplaçable au doigt (synchronisé avec le curseur sur la carte).
   - 4 `StatCell` (gap 6) : DÉPART 189 m · ARRIVÉE 193 m · D+ **+6 m** (accent) · D− −2 m.

### 5.6 Écran 6 — Imprimer & exporter

`TopoMap` (100/35/40, grille). Tab bar EXPORT actif.

1. **Cadre d'impression** : zone claire x 90, y 130, 210 × 297 (proportion A4 portrait), bordure 2 `accent`. Le reste est couvert par 4 rectangles `mask` (0.55) : haut (0→130), bas (427→844), gauche et droite (90 de large).
   - Poignées : carrés 14 rayon 3 `accent` centrés sur les 4 coins (84/292, 124/419).
   - Étiquette centrée au-dessus (y 102) : « A4 portrait · 1:1 250 » = `format + " portrait · " + échelle`, `mono(11)` `accent`, fond `bg` rayon 6, padding 3 × 8.
   - Le cadre suit format et échelle (ratio de la feuille).
2. **Titre** (L/R 12, T 54, h 40) : « IMPRIMER & EXPORTER » `condensed(22)` tracking 1 `text`, directement sur le masque.
3. **Feuille** (y 440 → 92, padding 8/16/12, gap 10) :
   - `SegmentedBar` 2 segments h 34 `condensed(14)` tracking 0.8 : **PAPIER** (défaut) · APPAREILS.
   - **Onglet Papier** (colonne gap 8) :
     - Ligne FORMAT : libellé largeur 58 `condensed(12,.semibold)` tracking 0.6 `muted` + 4 `OutlineChip` `mono(12)` : **A4** · A3 · A2 · A1.
     - Ligne ÉCHELLE : idem, `mono(11.5)` : **1:1 250** · 1:5 000 · 1:25 000.
     - Options : grille 2 × 2 de `CheckChip` (gap 6) : Papier waterproof (on) · Grille MGRS en marge (on) · Légende + déclinaison (on) · Repères terrain (off). *Le code les renomme « Haute définition 300 dpi » et « Légende + convergence » — voir README, garder ces libellés.*
     - `PrimaryButton` « GÉNÉRER LE PDF D'IMPRESSION » (h 46).
   - **Onglet Appareils** (colonne gap 6) : liste radio — boutons min-h 44, padding 0 × 10, rayon 10, fond `card`, bord `accent` si sélectionné sinon `stroke` ; radio 16 (`CheckChip round`) ; nom `body(14,.semibold)` + détail `mono(10.5)` `muted` :

     | Clé | Nom | Détail |
     |---|---|---|
     | ATAK (défaut) | ATAK / iTAK | data package · GeoPackage + points *(code : KMZ)* |
     | Garmin | GPS Garmin | Custom Maps (.kmz) + waypoints |
     | GPX | GPX | points et itinéraires seuls |
     | MBTiles | MBTiles | tuiles hors ligne, toutes couches |

     Puis `PrimaryButton` « EXPORTER LA ZONE » (h 44, marge haute 2).

---

## 6. Navigation et états

```
           ┌──────── tab bar ───────────────────────────────┐
           │ CARTE(2)  TERRAIN(5)  EXPORT(6)  HORS LIGNE(1)  CALQUES(3) │
           └────────────────────────────────────────────────┘
 (2) Carte ── bouton calques ──▶ (3) feuille Calques ── ✕ ──▶ (2)
 (2) Carte ── règle / appui long ──▶ (4) Fiche point ── ‹ ──▶ (2)
 (1) Hors ligne ── OUVRIR ──▶ (2)
```

États interactifs à respecter :

| Écran | État | Défaut |
|---|---|---|
| 2 | format de la barre de coordonnées | MGRS |
| 3 | `{cad, lidar, plan}` × `{on, opacité}` ; `grid`, `poi` ; format | voir §5.3 ; MGRS |
| 5 | outil | Profil |
| 6 | onglet, format, échelle, options, appareil | Papier, A4, 1:1 250, {wp, grid, leg}, ATAK |
| 1 | échelle de téléchargement | 1:25k |

Le format de coordonnées choisi en Calques s'applique partout (barre de l'écran 2, ordre du tableau de l'écran 4).

Animations : toggles 0,18 s `.snappy` ; feuilles avec la présentation native ; aucune autre animation décorative.

---

## 7. Accessibilité (exigée par la maquette)

- Vrais boutons et liens ; chaque bouton à icône seule a un label : « Saisir des coordonnées », « Calques », « Orienter vers le nord », « Mesurer distance et azimut », « Ma position », « Ajouter une zone », « Fermer », « Retour à la carte ».
- Toggles : trait `.isToggle` + valeur « activé / désactivé » ; segments et chips : `.isSelected`.
- Le réticule, les tracés et les décors sont masqués à VoiceOver ; la carte de France a le libellé « Zones hors ligne : Alsace téléchargée, Île-de-France en cours » ; le profil « Profil altimétrique : de 189 m au départ à 193 m à l'arrivée ».
- Tab bar : onglet courant marqué sélectionné.
- Contraste : ne pas éclaircir `muted` ni assombrir `text` ; les couples de la palette passent 4.5:1 sur `bg`.

---

## 8. Recette visuelle (checklist pour l'agent)

1. Comparer chaque écran en capture simulateur iPhone 15 (390 × 844) à la planche correspondante ; superposer à 50 % : écart toléré ≤ 2 pt.
2. `grep` dans `Screens/` : aucun `Color(hex:` ni `.system(size:` hors `Theme.swift` / `Components.swift`.
3. Positions clés : bloc haut à y 58 ; colonne de boutons à y 196 ; échelle à B 116 ; Ma position à B 112 ; tab bar 92 ; feuilles aux y du §3.2.
4. Basculer le mode nuit : tout doit passer en noir/rouge sans exception.
5. Vérifier VoiceOver sur les 8 libellés du §7.
6. Polices embarquées (`fetch-fonts`) : sinon le repli SF est acceptable mais les largeurs changent — refaire la recette avec les vraies polices.

---

## Annexe A — Tracés SVG des icônes (viewBox 0 0 24 24, sans remplissage)

| Icône | Tracé |
|---|---|
| Carte (CARTE) | `M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z` + `M9 3v15M15 6v15` |
| Montagne (TERRAIN) | `M2 20l7-11 4 6 3-4 6 9z` |
| Imprimante (EXPORT) | `M6 9V3h12v6` + `rect 3,9 18×8 rx1` + `M7 14h10v7H7z` |
| Téléchargement (HORS LIGNE) | `M12 4v11M7 10l5 5 5-5M4 20h16` |
| Calques | `M12 3l9 5-9 5-9-5 9-5z` + `M3 13l9 5 9-5` |
| Loupe | `circle 11,11 r7` + `M20 20l-4-4` |
| Règle | `rect 2,8 20×8 rx1 rotate(-35 12 12)` + `M8.5 9.5l1.5 2M11.5 7.5l1 1.6M14.5 5.5l1.5 2` |
| Flèche nord (viewBox 18×24, pleine) | nord `M9 1l5 11H4z` `accent` ; sud `M9 23l5-11H4z` `dim` |
| Ma position | `circle 12,12 r6` + `M12 2v4M12 18v4M2 12h4M18 12h4` |
| Fermer | `M6 6l12 12M18 6L6 18` |
| Retour | `M15 5l-7 7 7 7` |
| Plus | `M12 5v14M5 12h14` |
| Coche | `M5 12l5 5 9-10` |
| Cap azimut | `M12 2l7 19-7-4-7 4z` |
| Enregistrer | `M6 3h12v18l-6-4-6 4z` |
| Partager | `M12 15V3M7 8l5-5 5 5M5 14v6h14v-6` |
| Clocher | `M12 2v4M10 4h4M8 22V10l4-4 4 4v12M5 22h14` |
| Bâtiment (Koïfhus) | `M4 21V9l8-5 8 5v12M9 21v-6h6v6` |
| Zone dégagée | `M4 4h16v16H4z M4 4l16 16M20 4L4 20` |
| Point d'eau | `M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z` |

## Annexe B — Données de démonstration

Toutes les valeurs affichées (coordonnées, altitudes, parcelle TY 0041, 2 186 m², INSEE 68066, 249 m / 325° / 5772 mil, profil 189 → 193 m, D+ 6, D− 2) proviennent de la maquette et servent de **jeu de test** : les conversions de `Geo/Coordinates.swift` doivent retrouver exactement MGRS, UTM et Lambert 93 du tableau §5.4 pour 48.07734 N / 7.35820 E. En production, elles viennent des services IGN (`Services/IGNServices.swift`).
