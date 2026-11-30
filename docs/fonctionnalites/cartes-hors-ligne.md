# Cartes hors ligne

> **Statut :** implémenté (Web vérifié, natif non vérifié) · **Maj :** 2026-11-30

## 1. Usage

1. Cadrer la zone sur la carte, toucher le bouton de téléchargement (ou Réglages → Cartes hors ligne).
2. Choisir un nom et les niveaux de zoom ; les couches actives sont incluses. Le nombre exact de tuiles et
   un poids estimé s'affichent avant de lancer.
3. Suivre, mettre en pause, reprendre, voir ou supprimer chaque zone.

## 2. Limites imposées

| Limite | Valeur |
| :--- | :--- |
| Requêtes simultanées | 4 (`429`/`503` freinent tous les téléchargements) |
| Tuiles par zone | 20 000 |
| Espace total | 500 Mo |
| Échecs consécutifs avant arrêt | 12 (« interrompue », reprise possible) |

Reprendre une zone saute les tuiles déjà présentes. La suppression garde les tuiles partagées avec d'autres zones.
Le poids estimé vient de moyennes relevées en ville : indicatif.

## 3. Lecture sans réseau

| Plateforme | Stockage | Repli |
| :--- | :--- | :--- |
| Web | Cache Storage (https ou `localhost`) | Automatique : le cache est lu avant le réseau |
| iOS / Android | Un fichier par tuile (documents de l'app) | Quand une sonde IGN échoue (toutes les 20 s), la carte lit `file://` et agrandit le dernier niveau téléchargé |

## 4. Architecture

`lib/offline/` : `tile-calculator` (calculs purs), `download` (file bornée, `TileStore` injecté),
`zones` (limites, purge), `tile-store(.web)`, `fetch-tile`. État : `state/offline-context`, `use-zone-jobs`.
Une future lecture **PMTiles** s'ajoute en fournissant l'interface `TileSource.read(tuile)` au protocole Web ;
le natif demandera un support dans MapLibre.

## 5. Limites connues

- Web : les **tuiles** sont disponibles hors ligne, pas l'application elle-même (pas de service worker) :
  la page doit déjà être ouverte.
- L'application doit rester ouverte pendant un téléchargement.
- Recherche d'adresse et altitude nécessitent le réseau (la saisie MGRS fonctionne sans).
- Natif : stockage, sonde et affichage `file://` à valider sur appareil.

## 6. Vérification

Tests : `lib/offline/__tests__/`. Navigateur (2026-11-30) : zone de Colmar, 68/68 tuiles ; navigation et zoom
conservés avec les requêtes IGN bloquées.
