# Veille Technique par Technologie

Ce dossier accueille les notes de veille, extraits de documentation et exemples par technologie. **Il ne remplace pas** les documents de référence du projet : la source de vérité reste [`../00_sommaire.md`](../00_sommaire.md) et [`../01_architecture_infra.md`](../01_architecture_infra.md).

| Dossier | Sujet |
| :---- | :---- |
| `drizzle-docs/` | Drizzle ORM, migrations, PostGIS |
| `expo-docs/` | Expo, EAS, rendu universel |
| `harvester-docs/` | Documentation officielle **Harvester HCI (SUSE)** : virtualisation, stockage, réseau (à ne pas confondre avec notre worker `harvester/`, documenté dans [`../04_api_cache_harvester.md`](../04_api_cache_harvester.md)). |
| `hono-docs/` | Hono, middlewares, validation |
| `podman-docs/` | Podman rootless, SELinux, Compose |
| `react-native-docs/` | Composants et performance mobile |

## Récupération (dossiers non versionnés)

Les sous-dossiers sont des **copies locales** de documentations officielles (≈ 97 Mo) : ils sont exclus de Git (`.gitignore`) pour garder le dépôt léger. Pour les recréer :

| Dossier | Source officielle |
| :---- | :---- |
| `drizzle-docs/` | https://github.com/drizzle-team/drizzle-orm-docs (`src/content/docs`) |
| `expo-docs/` | https://github.com/expo/expo (`docs/`) |
| `harvester-docs/` | https://github.com/harvester/docs |
| `hono-docs/` | https://github.com/honojs/website (`docs/`) |
| `podman-docs/` | https://github.com/containers/podman (`docs/`) |
| `react-native-docs/` | https://github.com/facebook/react-native-website (`docs/`) |

## Règles

- Un fichier = une source ou un sujet précis, avec sa date de consultation.
- Toujours indiquer la version concernée.
- Ne pas copier de secrets, de clés ou de données personnelles.
- Lorsqu'une note contredit la documentation du projet, mettre à jour le document de référence et signaler l'écart.

Le script `extracteur_de_documentation_api_data_gouv_fr.sh` sert à extraire la documentation de l'API data.gouv.fr.
