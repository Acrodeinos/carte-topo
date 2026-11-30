# 06 — Charte UX/UI, Glassmorphisme Empilé & Accessibilité

> **Chapitre 6** | **Statut :** Obligatoire (synchro `frontend/src/constants/theme.ts` + Livre Blanc UX) | **Maj :** 2026-11-30
> **Usage :** Appliquer à tout écran ou composant React Native / Web. Navigation ancrée & CLS : [05_frontend_spa_offline.md](./05_frontend_spa_offline.md).

## 1. Principes Ergonomiques & « Normalité » Visuelle

- **Loi de Jakob (emplacements canoniques) :** logo / retour accueil en **haut-gauche** ; profil / panier / paramètres en **haut-droite** ; CTA principal en **bas-droite** du conteneur ou sur l'axe de lecture. Affordances explicites : tout élément cliquable doit *ressembler* à un cliquable (contraste, bordure, curseur, hover).
- **Loi de Hick :** masquer la complexité secondaire ; n'afficher au premier plan que l'utile à l'instant $t$ (1 seule intention/action principale par écran ou carte).
- **Loi de Fitts :** cibles d'action larges (≥ `48 × 48 px`), proches du foyer d'attention, espacées d'au moins `8px`.

## 2. Chromie Douce & Glassmorphisme Empilé (Style Apple / « Clouds »)

**Règle absolue :** jamais de blanc pur (`#FFFFFF`) en fond global ni de noir absolu (`#000000`) même au dernier niveau d'empilement (évite éblouissement et *halation*).

### Design Tokens réels `[IMPL]` — charte Carte Topo (`frontend/src/constants/theme.ts`)

> **Surcharge produit (2026-11-30) :** l'application Carte Topo applique le white paper
> [`ATAK2026/WHITEPAPER-UI.md`](./ATAK2026/WHITEPAPER-UI.md) (palette olive/ambre, toujours foncée, Barlow / Barlow Condensed / IBM Plex Mono),
> qui **remplace** les tokens « Clouds » ci-dessous pour ce produit. Les principes (Jakob/Hick/Fitts, AA, ≥ 48 px, zéro `#FFF`/`#000` en fond) restent valables.

| Token (`Colors.light` = `Colors.dark`) | Valeur | Rôle |
| :--- | :--- | :--- |
| `bg` (= `background`) / `panel` / `sheet` | `#181B14` / 94 % / 97 % | Fond, panneaux flottants sur la carte, feuilles |
| `card` (= `backgroundElement`) / `control` (= `backgroundSelected`) | `#20241A` / `#2A2F22` | Cartes, cellules / boutons secondaires, séparateurs |
| `stroke` (= `glassBorder`) / `handle` | `#3A3F2E` / `#4A4F3C` | Bordures 1 px, piste off / poignées |
| `text` / `textSoft` / `muted` (= `textSecondary`) / `dim` | `#ECE8D8` / `#C9C7B2` / `#A9A893` / `#6B6E5C` | Texte principal → atténué |
| `accent` / `accentHover` / `accentDeep` | `#E4A72B` / `#F2C35E` / `#3A3018` | Ambre : sélection, CTA, réticule / fond de puce sélectionnée |
| `paper` / `gridBlue` / `mask` / `halo` | `#F1EAD6` / `#1F4E7A` / `rgba(12,14,10,.55)` / `rgba(31,29,26,.35)` | Sous les tuiles, carroyage, masque d'impression, halo du réticule |
| `danger` / `success` (+ `*Soft`) | `#FF8F7A` / `#B5CF8A` | Erreurs & confirmations (lisibles sur olive) |

- **Typographie :** `frontend/src/constants/fonts.ts` — `body()`, `condensed()`, `mono()` (polices `@expo-google-fonts/*`, chargées dans `app/_layout.tsx`).
- **Composants :** `components/ui/` — `labels` (`SectionLabel`, `InfoPill`, `SheetHandle`, `StatCell`), `buttons` (`PrimaryButton`, `SecondaryButton`, `MapIconButton`, `TagButton`), `controls` (`TopoToggle`, `SegmentedBar`, `OutlineChip`), `icon` (icônes au trait de l'annexe A, `react-native-svg` ; jamais d'emoji).
- **Mise en page :** `Layout` (`top: 58`, `edge: 12`, `tabBar: 92`, `toolsTop: 196`, `locateBottom: 112`, `scaleBottom: 116`) ; `Radius` (chips 8, petits 10, cartes 12, recherche 14, feuilles 22).
- **Spacing :** `half: 2`, `one: 4`, `two: 8`, `three: 16`, `four: 24`, `five: 32`, `six: 64`. `MaxContentWidth: 800`.

### Translucidité Empilée (Assombrissement Optique Naturel) `[SPEC]`
Une **unique couche de verre dépoli translucide** (faible opacité teintée + léger dégradé vertical + filet spéculaire `1px`) est réutilisée à chaque niveau ; leur superposition physique assombrit progressivement chaque niveau imbriqué selon $\alpha_{\text{cumulée}}(n) = 1 - (1 - \alpha)^n$ :

| Niveau | Mode Clair (base albâtre `#F6F7F9` / ciel `#f3f9ff`) | Mode Sombre (base ardoise `#2B303A` / `#0f172a`) | Construction |
| :--- | :--- | :--- | :--- |
| **0 (Fond)** | `#F6F7F9` / `#f3f9ff` | `#2B303A` / `#0f172a` | Canevas de départ doux |
| **1 (Domaine)** | $\approx$ `#EEF0F4` | $\approx$ `#242932` | $1\times$ vitre (`rgba(20,28,44,0.035)` clair / `rgba(10,13,18,0.20)` sombre) + `blur(20..22px) saturate(135..140%)` |
| **2 (Fonctionnel)** | $\approx$ `#E6E9EF` | $\approx$ `#1E222A` | $2\times$ même vitre empilée |
| **3 (Atomique)** | $\approx$ `#DEE2EA` | $\approx$ `#191C23` | $3\times$ même vitre empilée (dernier niveau de carte autorisé) |
| **Bouton / Action** | $\approx$ `#D3D8E3` | $\approx$ `#14171D` (> `#000`) | $4\times$ couche ; `:hover`/`:active` = +4–6 % de voile sombre + renforcement bordure |

- **Bordures spéculaires (`1px`) :** clair `rgba(255,255,255,0.65)` (haut) / `rgba(20,28,44,0.08)` ; sombre `rgba(255,255,255,0.09)` ; ombre diffuse `0 10px 30px rgba(74,159,232,0.12)` ; `radial-gradient` décoratifs avec `pointer-events: none`.
- **Budget GPU & replis :** max **2 couches `backdrop-filter` actives** superposées sur appareils modestes (les couches plus profondes conservent l'empilement alpha translucide sans blur additionnel) ; jamais animer `backdrop-filter` ; repli `@supports not (backdrop-filter: blur(...))` opaque (`#eef6ff` / `#1e293b`) ; respecter `prefers-reduced-transparency` et `prefers-reduced-motion`.

## 3. Cartes Récursives (≤ 3 Niveaux) & Arrondi Unique Normé

1. **Niveau 1 — Carte Domaine (macro) :** thématique ou étape complète, `padding: 24px`, porte l'ancre `id="section-..."`.
2. **Niveau 2 — Carte Fonctionnelle (méso) :** sous-ensemble logique comparable, `padding: 16px`.
3. **Niveau 3 — Carte Atomique (micro) :** unité indivisible / option sélectionnable, `padding: 12px`. **INTERDIT d'imbriquer une carte dans un Niveau 3** (uniquement boutons & tags).
- **Zéro angle vif ($90^\circ$ / `< 10px` interdit) :** cartes L1–L3, boutons, inputs, nav, modales, médias et squelettes partagent un **rayon d'arrondi unique normé** (`--radius-standard: 14px..16px` ; `theme.ts` : `input: 14`, `tag: 16`, `card: 20`, `pill: 9999`).

## 4. Tags, Micro-Labels & Formulaires Progressifs (TDAH-Friendly)

- **Segmentation par Tags :** encapsuler les attributs d'un même niveau en tags arrondis (`--radius-standard` ou `9999px`), alignés en `flex-wrap: wrap; gap: 6px..8px` :
  - *Statut* : voile pastel translucide + texte contrasté même famille (ex. vert sauge + `#1E6B38`).
  - *Contexte / Localisation* : surface empilée + icône `12px` à gauche (`[📍 Lyon]`, `[📦 Lot #402]`).
  - *Métriques / Quantités* : `font-variant-numeric: tabular-nums`.
- **Test de masquage + Micro-label discret :** chaque donnée doit être intelligible **sans label** (formatage explicite : `149,00 € TTC`, `En stock`, icône, position) ET accompagnée d'un **micro-label de réassurance** (`10–11px`, teinte secondaire atténuée, au-dessus/préfixe : `TARIF`, `RÉFÉRENCE`) levant tout doute sans surcharger le scan.
- **Proximité & Formulaires progressifs :** actions (modifier/supprimer/ajouter) en tag collé à la valeur cible, regroupées dans une bulle contextuelle de **1 à 2 champs max** (placeholders évocateurs, zéro formulaire monolithique ouvert en permanence).
- **Zones destructives :** masquées par défaut sous un accordéon discret ouvert sur intention explicite.

## 5. Accessibilité Intergénérationnelle (Personnes Âgées & WCAG AA)

- **Typographie :** texte courant **≥ 17–18px** (micro-labels optionnels `10–11px` uniquement en filet de sécurité non indispensable), titres `24–32px`, interligne `1.5–1.6`.
- **Contraste & Clarté :** WCAG AA (`≥ 4.5:1` texte, `≥ 3:1` titres), jamais d'information uniquement par couleur ; vocabulaire simple, libellés explicites (`Enregistrer mes informations` > `OK`), icônes + texte, retour visible.
- **Focus & Zoom :** cibles ≥ `48 × 48 px`, focus clavier contrasté, utilisable à **200 % de zoom** sans chevauchement, aucune action chronométrée.

## 6. Checklist UI avant Mise en Production

- [ ] **Jakob / SPA :** conventions canoniques respectées, zéro rechargement de page.
- [ ] **Chromie douce :** zéro `#FFFFFF` en fond clair, zéro `#000000` atteint en sombre.
- [ ] **Verre empilé :** même couche translucide empilée L1→L3→boutons (≤ 2 blurs actifs si appareil modeste) + repli opaque.
- [ ] **Profondeur & Arrondi :** ≤ 3 niveaux de cartes, zéro coin vif, `--radius-standard` uniforme.
- [ ] **Tags & Intuitivité :** données segmentées en tags, test de masquage réussi + micro-labels discrets.
- [ ] **Asynchronisme & Ancres :** micro-spinner adjacent sans CLS, valeur préservée (`opacity: 0.6`), fil d'Ariane ScrollSpy + `scroll-margin-top`.
