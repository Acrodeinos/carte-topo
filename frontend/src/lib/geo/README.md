# `lib/geo` — Coordonnées & mesures terrain

Fonctions pures, sans dépendance, partagées par iOS / Android / Web.

| Fichier | Rôle |
| :--- | :--- |
| `utm.ts` | WGS 84 ↔ UTM (Snyder), zone, bande de latitude |
| `mgrs.ts` | MGRS aller-retour, saisie libre MGRS ou « lat, lon » |
| `measure.ts` | Distance, azimut, millièmes OTAN, Lambert 93, convergence, nord de référence |
| `format.ts` | Affichage : coordonnées (MGRS/UTM/WGS84/L93), distances, azimuts, échelle |

Valeurs de contrôle (point de la maquette, Colmar) : `48.07734 N, 7.35820 E` →
UTM `32U 377714 E 5326200 N`, MGRS `32U LU 77714 26200` (la maquette tronquait à 77713, écart < 1 m) ;
Lambert 93 `X 1 024 408,87 · Y 6 784 181,95` pour 48.077417 N / 7.358411 E, identique au géocodeur IGN.
