# Documentation — Carte Topo

> **Point d'entrée unique** (humains et agents). Ne charger que les pages utiles à la tâche.
> **Maj :** 2026-11-30

Carte Topo est une application de cartographie terrain (cartes IGN, coordonnées MGRS/UTM, repères et
traces utilisables sans réseau), avec une API et un worker d'ingestion géographique.

## Par besoin

| Je veux… | Page |
| :--- | :--- |
| Comprendre le système et le dépôt | [architecture.md](./architecture.md) |
| Lancer, configurer, sauvegarder, déployer, dépanner | [exploitation.md](./exploitation.md) |
| Travailler sur l'API ou la base | [backend.md](./backend.md) |
| Travailler sur la collecte de données | [harvester.md](./harvester.md) |
| Travailler sur l'application (écrans, état) | [frontend.md](./frontend.md) |
| Respecter l'interface | [design/ux-ui.md](./design/ux-ui.md) · [design/white-paper-ui.md](./design/white-paper-ui.md) |
| **Avant d'écrire du code** : règles et pièges connus | [contribuer.md](./contribuer.md) |
| Savoir ce qui est fait, vérifié, et ce qui reste | [suivi.md](./suivi.md) |

## Par fonctionnalité

| Fonctionnalité | Page |
| :--- | :--- |
| Repères hors ligne, synchronisation et conflits | [fonctionnalites/synchronisation.md](./fonctionnalites/synchronisation.md) |
| Cartes téléchargées pour le hors ligne | [fonctionnalites/cartes-hors-ligne.md](./fonctionnalites/cartes-hors-ligne.md) |
| Import / export GPX, KML, GeoJSON | [fonctionnalites/echange-de-donnees.md](./fonctionnalites/echange-de-donnees.md) |
| Coordonnées, grille MGRS, traces et profils | [fonctionnalites/geodesie-grille-traces.md](./fonctionnalites/geodesie-grille-traces.md) |

## Autres dossiers

| Dossier | Statut |
| :--- | :--- |
| [specs/](./specs/plateforme.md) | Idées **non implémentées** héritées du socle « Universal Stack » |
| [plans/](./plans/2026-11-30-plan-global.md) | Plans d'action et leur bilan |
| [veille/](./veille/README.md) | Notes sur les technologies (non normatives) |
| [../archive/](../archive/README.md) | Prototype SwiftUI, en référence uniquement |
| [ATAK2026/](./ATAK2026/README.md) | Web app du prototype, **publiée** par GitHub Pages : ne pas déplacer |

## Règle de tenue à jour

Dans la même session que le code : la page concernée, [suivi.md](./suivi.md), et tout piège nouveau
dans [contribuer.md](./contribuer.md). Une page décrit **le code tel qu'il est** ; ce qui n'existe pas va dans `specs/`.
