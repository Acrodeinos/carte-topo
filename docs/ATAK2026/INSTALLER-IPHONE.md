# Installer Carte Topo comme une vraie app iPhone

L'app est une app iPhone native (SwiftUI), pas une page web. **Elle démarre et fonctionne sans Internet**. Hors connexion, on dispose de :

- **Carte de France intégrée** (Plan IGN, zooms 5 à 10, jusqu'au 1:500 000 environ). Elle est livrée dans l'app.
- **Zones téléchargées** depuis l'onglet HORS LIGNE (détail jusqu'au 1:5 000).
- **Cartes déjà consultées**, gardées en cache.

Au-delà du détail disponible, la carte agrandit la tuile la plus proche au lieu d'afficher du vide. Les repères, les coordonnées MGRS/UTM/Lambert 93, la mesure, le cap azimut, la boussole, le GPS, les réglages, la sauvegarde et les exports PDF/KMZ/GPX/MBTiles fonctionnent hors ligne. Seuls la recherche d'adresse, l'altitude et la fiche cadastre demandent du réseau.

Taille estimée : environ 35 Mo, dont 23 Mo pour la carte de France intégrée (2 753 tuiles).

---

## Étape 1 · Fabriquer le fichier de l'app (.ipa), sans Mac

1. Créez un compte gratuit sur **github.com** (ce n'est pas un compte Apple).
2. Créez un dépôt et envoyez-y ce dossier `ATAK2026` (bouton « uploading an existing file », ou GitHub Desktop).
3. Ouvrez l'onglet **Actions**, puis **App iPhone** › **Run workflow**. La compilation se fait sur un Mac de GitHub, en 10 à 20 minutes environ.
4. Dans l'exécution terminée, téléchargez **CarteTopo-ipa** (section *Artifacts*) : vous obtenez `CarteTopo-non-signee.ipa`.

Avec un Mac, vous pouvez aussi lancer `xcodegen`, ouvrir le projet dans Xcode, puis brancher l'iPhone et faire ⌘R.

## Étape 2 · L'installer sur l'iPhone : 2 options

### Option A · Gratuite (identifiant Apple ordinaire) : SideStore ou AltStore

1. Installez **SideStore** (sidestore.io) en suivant son guide : il faut un PC une seule fois.
2. Envoyez `CarteTopo-non-signee.ipa` sur l'iPhone (AirDrop, iCloud Drive, OneDrive…).
3. Dans SideStore : **+** puis choisissez le fichier .ipa. L'app apparaît sur l'écran d'accueil.

⚠️ **Règle d'Apple, impossible à contourner :** avec un identifiant gratuit, la signature expire au bout de **7 jours**. SideStore la renouvelle depuis l'iPhone (il suffit d'ouvrir SideStore et de toucher « Refresh » avant l'échéance, avec du réseau). Si on oublie, l'app ne s'ouvre plus jusqu'au renouvellement, mais **les repères et les cartes sont conservés**.

### Option B · Définitive : compte Apple Developer (99 €/an)

C'est la seule façon d'avoir une app **gardée sans renouvellement** :
- **Ad Hoc** : jusqu'à 100 iPhone déclarés, installation valable 1 an.
- **TestFlight** : invitations par lien, chaque version reste valable 90 jours.
- **App Store** : publique ou non listée.

Pour que GitHub signe l'app tout seul, ajoutez ces secrets dans le dépôt (*Settings › Secrets › Actions*) :

| Secret | Contenu |
|---|---|
| `P12_BASE64` | certificat « Apple Distribution » exporté en .p12, encodé en base64 |
| `P12_PASSWORD` | mot de passe du .p12 |
| `PROFILE_BASE64` | profil de provisionnement Ad Hoc pour `fr.cartetopo.app`, encodé en base64 |
| `PROFILE_NAME` | nom exact de ce profil |
| `TEAM_ID` | identifiant d'équipe Apple (10 caractères) |

L'exécution suivante produira aussi **CarteTopo-ipa-signee**. Installez-la avec Apple Configurator, Diawi ou un lien d'installation, sur les iPhone déclarés dans le profil.

## Étape 3 · Premier lancement, avec du réseau si possible

1. Au premier appui sur « Ma position », iOS demande l'accès au GPS.
2. Dans **HORS LIGNE**, cadrez votre secteur, choisissez l'échelle (1:25k ou 1:5k bâti) puis **+** : la zone reste sur l'iPhone.
3. Ensuite, plus besoin d'Internet sur ce secteur.
