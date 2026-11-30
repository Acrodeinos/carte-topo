# Carte Topo

Cartographie de terrain sur les données ouvertes de l'IGN, utilisable **sans réseau**. Une base de code
pour le Web, iOS et Android, avec une API de synchronisation et un worker de collecte géographique.

## Fonctions

- **Cartes IGN** : plan, orthophoto, relief LiDAR HD, cadastre, courbes de niveau, avec opacité par couche.
- **Coordonnées** : MGRS, UTM, WGS 84, Lambert 93 ; grille MGRS sur la carte ; azimuts en degrés ou millièmes.
- **Repères** hors ligne, synchronisés, avec arbitrage des conflits.
- **Cartes hors ligne** : télécharger la zone visible.
- **GPX · KML · GeoJSON** : import et export, traces avec profil altimétrique.
- **Collecte** : points d'eau, refuges et sommets d'OpenStreetMap ; jeux GeoJSON de data.gouv.fr.

> Web vérifié dans le navigateur ; **iOS et Android n'ont pas encore été testés sur appareil**.
> L'API n'a **pas d'authentification** : ne pas l'exposer sur Internet. Détail dans [docs/suivi.md](docs/suivi.md).

## Démarrer

Linux / macOS :

```bash
./start.sh
```

Windows (ou double-clic sur `start.cmd`) :

```powershell
.\start.ps1
```

Le script installe les outils manquants, démarre PostgreSQL/PostGIS, Redis, l'API et le worker
(Podman ou Docker), puis Expo : `w` Web, `a` Android, `i` iOS.

## Dépôt

| Dossier | Contenu |
| :--- | :--- |
| `frontend/` | Application Expo / React Native |
| `backend/` | API Hono, Drizzle, PostGIS |
| `harvester/` | Worker BullMQ et adaptateurs |
| `packages/shared-db/` | Schéma partagé |
| `docker/`, `scripts/`, `compose.yaml` | Exécution et automatisation |
| `docs/` | [Documentation](docs/README.md) |
| `archive/` | Prototype antérieur, en référence |

## Données et licences

Cartes et services © IGN, Géoplateforme (Licence Ouverte Etalab 2.0). Données OpenStreetMap
© contributeurs OSM (ODbL). Jeux data.gouv.fr : licence propre à chacun.
