# `state/` — état global

| Fichier | Rôle |
| :--- | :--- |
| `settings-context` | Réglages de carte et de mesure, persistés |
| `markers-context` · `use-sync` | Repères local-first et déclenchement de la synchro |
| `marker-types` · `markers-store` | Types et logique pure des repères |
| `outbox` · `sync-engine` | Cycle de vie des opérations, envoi et réception |
| `import-plan` | Import non destructif |
| `tracks-context` | Traces importées (appareil seulement) |
| `offline-context` · `use-zone-jobs` | Zones hors ligne et téléchargements |
| `focus-context` | Recentrage de la carte et dernière vue |

Protocole : [`../../../docs/fonctionnalites/synchronisation.md`](../../../docs/fonctionnalites/synchronisation.md).
