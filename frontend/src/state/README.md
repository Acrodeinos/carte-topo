# `state/` — État global (Contextes React)

| Fichier | Rôle |
| :--- | :--- |
| `settings-context.tsx` | Réglages carte (couches, coordonnées, azimuts, nord, déclinaison) persistés (`AsyncStorage`) |
| `markers-store.ts` | Logique **pure** des repères + file hors ligne (`putLocal`, `deleteLocal`, `ack`, `mergeServer`) |
| `markers-context.tsx` | Repères local-first : affichage immédiat, file rejouée (≤ 50 ops/passage), synchro `/api/markers` toutes les 30 s |
| `focus-context.tsx` | Demandes de recentrage de la carte depuis n'importe quel écran |

Conflits : une opération locale en attente n'est jamais écrasée par une lecture serveur ; le serveur arbitre ensuite par `updatedAt` (dernière écriture gagnante).
