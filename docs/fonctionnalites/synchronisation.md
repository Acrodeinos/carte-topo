# Synchronisation hors ligne des repères

> **Statut :** implémenté · **Maj :** 2026-11-30

## 1. Objectif et portée

Créer, modifier et supprimer des repères sans réseau, puis les synchroniser sans doublon ni écrasement
silencieux. **Exclus :** comptes et propriété des repères, synchronisation des traces et des zones.

## 2. Côté appareil

- Repères et **file d'opérations** sont enregistrés ensemble, dans une seule clé.
- Une seule opération par repère : la plus récente remplace, en gardant la version serveur d'origine (`base`).
- Avant chaque envoi, la version envoyée est notée (`sent`) : un accusé perdu ne crée pas de faux conflit.

| État | Sens | Sortie |
| :--- | :--- | :--- |
| `synced` | Aucune opération en file | — |
| `pending` | À envoyer | Envoi automatique |
| `conflict` | Modifié aussi ailleurs | « Garder la mienne » ou « Prendre le serveur » (Réglages) |
| `error` | Refus définitif (`400`, `413`, `422`) | Bouton « Sync » |

Déclencheurs : démarrage, chaque action, toutes les 30 s, retour au premier plan, retour du réseau (Web).
Bornes par passage : 50 envois, 20 pages reçues.

## 3. Côté serveur

La ligne est verrouillée, puis `lib/marker-conflicts.ts` décide :

| Situation | Décision |
| :--- | :--- |
| Repère inconnu | Appliquer |
| Contenu identique (rejeu) | Ne rien faire, succès |
| La version stockée figure dans `known` | Appliquer (version strictement croissante) |
| Sinon (modifié ou supprimé ailleurs) | `409` avec la version serveur |
| Suppression d'un repère absent ou déjà supprimé | Succès sans effet |
| `known` absent (ancien client) | La date la plus récente gagne |

Une date client à plus de 5 minutes dans le futur est plafonnée.

## 4. Réception

Le curseur porte sur `synced_at` (**heure serveur**), pas sur la date de l'appareil. Les pages sont
chaînées par `next = { since, after }` ; `serverTime` recule de 10 s pour couvrir les écritures simultanées
(la fusion est idempotente). Un repère ayant une opération locale n'est jamais écrasé.

## 5. Fichiers

`frontend/src/state/{marker-types,markers-store,outbox,sync-engine,use-sync,markers-context}`,
`components/markers/{sync-badge,conflict-list}`, `lib/markers-api.ts` ;
`backend/src/{routes/markers*,db/markers-repo,lib/marker-conflicts}`, migration `0004`.

## 6. Tests et limites

- Scénario « mode avion », accusé perdu, édition pendant l'envoi, deux appareils, pagination
  (`state/__tests__/sync-engine.test.ts`) ; règles serveur (`marker-conflicts.test.ts`).
- Le serveur des tests clients est factice : le contrat réel est couvert par les tests backend et `smoke-test.sh`.
- Deux onglets Web ouverts sur le même appareil partagent le stockage sans coordination.
