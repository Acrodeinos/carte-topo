# Coordonnées, grille MGRS, traces

> **Statut :** implémenté · **Maj :** 2026-11-30 · Code : `frontend/src/lib/geo/`

## 1. Coordonnées et mesures

| Fichier | Rôle |
| :--- | :--- |
| `utm.ts` | WGS 84 ↔ UTM (Snyder), exceptions Norvège et Svalbard |
| `mgrs.ts` | MGRS aller-retour, saisie MGRS ou « lat, lon » |
| `measure.ts` | Distance, azimut, millièmes OTAN (6400), Lambert 93, convergence, nord de référence |
| `format.ts` | Affichage |

Référence (Colmar, 48.07734 N 7.35820 E) : `32U 377714 E 5326200 N`, `32U LU 77714 26200`.
Les tests comparent l'UTM à un calcul **indépendant** (séries de Krüger) : écart < 1 m en France, aux bords de
fuseau, sur Greenwich, dans l'hémisphère Sud et à ± 80°. Lambert 93 : au centimètre du géocodeur IGN.

Saisie refusée plutôt que devinée : deux groupes MGRS de longueurs différentes, coordonnée vide.

## 2. Grille MGRS

Activation dans Calques. Pas selon le zoom : 100 km (≥ 6), 10 km (≥ 9), 1 km (≥ 12), 100 m (≥ 15).
Lignes découpées au méridien de chaque fuseau, limite de fuseau épaissie, lignes principales tous les
10 pas. Au-delà de 120 lignes par fuseau, le pas augmente. Recalcul seulement quand la vue sort de l'emprise
alignée (`snapBounds`). **Limite :** pas d'étiquettes sur les lignes (le réticule donne la coordonnée).

## 3. Traces

Importées (voir [echange-de-donnees.md](./echange-de-donnees.md)), affichées sur la carte, listées dans
Réglages avec distance, D+, D− (variations < 3 m ignorées) et profil altimétrique. Les altitudes sont celles
du fichier. **Limites :** pas d'enregistrement de trace en direct, pas de synchronisation.
