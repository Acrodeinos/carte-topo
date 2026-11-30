# Mettre Carte Topo sur l'iPhone via GitHub (comme le Shot Timer)

C'est le même principe que le Shot Timer. L'app est publiée gratuitement sur **GitHub Pages**, puis ajoutée à l'écran d'accueil depuis Safari. Il n'y a ni compte Apple ni App Store, et rien à renouveler.

Après la première ouverture, elle **démarre et fonctionne sans Internet** :
- **Carte de France intégrée** (Plan IGN, jusqu'au 1:500 000 environ, 23 Mo), installée automatiquement au premier lancement.
- **Cartes détaillées déjà regardées** avec du réseau (environ 3 000 morceaux), qui restent disponibles.
- Repères, coordonnées, mesure, GPS, mode nuit, réglages et sauvegarde.

Il faut du réseau pour la recherche d'adresse, l'altitude et le détail des zones jamais consultées.

## 1. Créer le dépôt (une seule fois)

1. Sur **github.com**, connectez-vous, puis **New repository**.
2. Nom : `carte-topo`, visibilité **Public**, puis **Create repository**.

## 2. Envoyer les fichiers

1. Dans le dépôt, cliquez sur **uploading an existing file**.
2. Ouvrez le dossier `webapp` dans l'explorateur Windows et glissez **tout son contenu** dans la page :
   - `index.html`, `manifest.webmanifest`, `sw.js`
   - le dossier `icons` (3 images)
   - le dossier `basemap` (`france.json`, `france-z5-9.bin`, `france-z10.bin`)
3. Attendez la fin de l'envoi (environ 24 Mo), puis **Commit changes**.

## 3. Activer la publication

1. **Settings** › **Pages**.
2. *Source* : **Deploy from a branch**, branche **main**, dossier **/ (root)**, puis **Save**.
3. Une à deux minutes plus tard, l'adresse s'affiche : `https://<votre-pseudo>.github.io/carte-topo/`

## 4. Sur l'iPhone

1. Ouvrez cette adresse dans **Safari**.
2. **Partager** (carré avec une flèche) › **Sur l'écran d'accueil** › **Ajouter**.
3. Lancez **Carte Topo** depuis l'écran d'accueil, **en Wi-Fi** : la carte de France s'installe toute seule. La progression s'affiche dans l'onglet HORS LIGNE.
4. Vérifiez en **mode avion** : l'app s'ouvre et la France s'affiche.

## Mettre à jour plus tard

Renvoyez les fichiers modifiés dans le dépôt (même méthode). L'iPhone prend la nouvelle version à la prochaine ouverture avec du réseau. Les repères ne sont pas touchés.

## À savoir

- Les repères et les réglages restent **sur l'iPhone** : rien n'est envoyé sur GitHub. Pour les garder ailleurs, utilisez Réglages › Sauvegarde.
- Le dépôt est public : toute personne qui a l'adresse peut installer l'app. Pour la partager, envoyez simplement l'adresse.
- Il n'y a pas d'export PDF, ATAK, Garmin ni MBTiles, et la déclinaison magnétique se saisit à la main. Ces fonctions sont celles de l'app native (voir `INSTALLER-IPHONE.md`).
