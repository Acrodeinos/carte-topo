# Carte Topo — app iPhone (SwiftUI + MapKit)

App de cartographie terrain réalisée à partir de la maquette « Carte topo militaire — UI iPhone » (6 écrans). Elle utilise les données ouvertes de l'IGN (Géoplateforme) : pas de clé d'API, pas de compte.

## Lancer le projet (sur un Mac)

```sh
brew install xcodegen          # une seule fois
sh scripts/fetch-fonts.sh      # facultatif : polices Barlow / IBM Plex Mono de la maquette
xcodegen                       # génère CarteTopo.xcodeproj à partir de project.yml
open CarteTopo.xcodeproj
```

**Carte de France intégrée (hors Git, ≈ 47 Mo) :** avant la première compilation, régénérez-la sous Windows avec `scripts\fetch-basemap.ps1` (tuiles Plan IGN, zooms 5–10, pour l'app iPhone) puis `scripts\pack-basemap.ps1` (paquets `webapp\basemap` pour la web app).

Il faut Xcode 15 ou plus récent et iOS 17 minimum. Choisissez votre équipe dans *Signing & Capabilities*, puis lancez l'app sur un iPhone. Le simulateur fonctionne aussi, sans boussole.

## Écrans (correspondance maquette → code)

| Maquette | Fichier | Ce qui fonctionne |
|---|---|---|
| 2 · Carte détaillée | `Screens/MapScreen.swift` | Recherche par adresse (géocodeur IGN), saisie MGRS ou lat/lon (bouton GRID), coordonnées du réticule (touchez la barre pour passer de MGRS à UTM, WGS84 puis Lambert 93), altitude RGE ALTI, flèche nord (remet la carte au nord), règle (mesure en direct distance, azimut et millièmes), échelle et carroyage, « Ma position ». |
| 3 · Calques | `Screens/LayersSheet.swift` | Plan IGN v2, relief LiDAR HD en mode produit, cadastre PCI, orthophoto, courbes de niveau. Chaque couche a un interrupteur et une opacité. La grille MGRS, les repères et le format de coordonnées sont aussi réglables. |
| 4 · Fiche point | `Screens/PointSheet.swift` | Appui long sur la carte : parcelle cadastrale (section, n°, contenance, INSEE), adresse la plus proche, altitude, 4 formats de coordonnées (touchez une ligne pour la copier), trait de mesure depuis votre position, Δ altitude. **Cap azimut** ouvre une boussole qui pointe vers la cible ; **Enregistrer** crée un repère ; **Partager** envoie le texte et un lien `geo:`. |
| 5 · Analyse terrain | `Screens/TerrainScreen.swift` | Fond LiDAR HD. **Profil** : courbe altimétrique déplaçable au doigt, D+ et D−. **Ligne de vue** : sol nu, courbure terrestre et réfraction, hauteurs observateur et cible réglables. **Pente** : calque IGN des pentes, pente maximale et moyenne. **Repères** : liste avec distance et azimut. |
| 1 · Hors ligne | `Screens/OfflineScreen.swift` + `Offline/OfflineManager.swift` | Cadrez une zone puis touchez + : les tuiles des couches actives sont téléchargées jusqu'à l'échelle choisie (1:250k à 1:5k). Vous pouvez mettre en pause, reprendre, supprimer une zone ou vider le cache. La carte lit toujours le cache disque d'abord, donc tout ce qui est téléchargé reste utilisable sans réseau. |
| 6 · Imprimer & exporter | `Screens/ExportScreen.swift` + `Export/Exporters.swift` | **Papier** : PDF de A4 à A1 à l'échelle exacte, avec carroyage, coordonnées en marge, légende, barre d'échelle, nord et convergence des méridiens. **Appareils** : KMZ géoréférencé (ATAK/iTAK), Garmin Custom Maps (.kmz) avec un .gpx, GPX seul, MBTiles. Les fichiers passent par la feuille de partage d'iOS (AirDrop, Fichiers…). |

## Ce qu'on a repris des applications professionnelles

- **ATAK / iTAK** (TAK, usage militaire et sécurité civile) : coordonnées MGRS partout, ligne distance/azimut en millièmes OTAN (6400), export vers TAK en KMZ.
- **Iphigénie, IGNrando', Géoportail** : fonds IGN, cadastre, LiDAR HD, coordonnées Lambert 93.
- **Gaia GPS, onX** : calques empilés avec une opacité par couche, zones hors ligne visibles sur une carte de France.
- **CalTopo** : impression à l'échelle avec carroyage en marge, profil altimétrique, couche des pentes, calcul de ligne de vue.
- **Avenza Maps, Garmin Custom Maps** : cartes raster géoréférencées utilisables sur GPS et autres appareils.

## Où la maquette a été adaptée

- L'option d'impression « Papier waterproof » ne changeait rien au fichier produit. Elle est remplacée par **« Haute définition 300 dpi »**.
- « Légende + déclinaison » devient **« Légende + convergence »**. La déclinaison magnétique demande le modèle WMM, qui n'est pas embarqué. La convergence grille/nord vrai, elle, est calculée exactement.
- L'export ATAK produit un **KMZ** (carte et points), importable dans ATAK comme dans iTAK, au lieu d'un data package GeoPackage.
- La ligne de vue est calculée sur le **RGE ALTI (sol nu)**. Le bâti et la végétation n'y entrent pas, et l'écran le précise.

## Sources de données (Géoplateforme IGN, accès public)

- Tuiles WMTS `data.geopf.fr/wmts` (TileMatrixSet `PM`) : `GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2`, `IGNF_LIDAR-HD_MNS_ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW`, `CADASTRALPARCELS.PARCELLAIRE_EXPRESS`, `ORTHOIMAGERY.ORTHOPHOTOS`, `ELEVATION.CONTOUR.LINE`, `ELEVATION.SLOPES`.
- Altimétrie : `data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation(Line).json` (ressource `ign_rge_alti_wld`).
- Géocodage : `data.geopf.fr/geocodage/search` et `/reverse`.
- Cadastre : `apicarto.ign.fr/api/cadastre/parcelle`.

Les conversions de coordonnées (`Geo/Coordinates.swift`) ont été vérifiées sur les valeurs de la maquette. Pour 48,07734 N / 7,35820 E, on obtient UTM 32U 377714 E 5326200 N et MGRS 32U LU 77713 26200. En Lambert 93, la conversion retrouve au centimètre près les coordonnées X/Y que renvoie le géocodeur IGN.
