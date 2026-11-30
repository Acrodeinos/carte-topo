# Import / export GPX, KML, GeoJSON

> **Statut :** implémenté · **Maj :** 2026-11-30 · Écran : Réglages → Importer · exporter

## 1. Ce qui est conservé

| Donnée | GPX 1.1 | KML 2.2 | GeoJSON |
| :--- | :---: | :---: | :---: |
| Repères : nom, type, description, altitude, date, identifiant | ✅ | ✅ | ✅ |
| Traces : segments, altitude | ✅ | ✅ | ✅ |
| Horodatage point par point des traces | ✅ | ❌ | ✅ (`coordTimes`) |

L'aller-retour export → import restitue repères et traces à l'identique (sauf la case ❌).

## 2. Règles d'import

- Format reconnu au contenu. Fichier ≤ 10 Mo, 5 000 repères au plus.
- Un élément invalide est **compté puis ignoré** ; le reste est importé.
- **Jamais destructif** : un repère identique ou modifié localement après la date du fichier est conservé.
  Sans identifiant, un point de même nom et position n'est pas dupliqué.
- Les repères importés rejoignent la file de synchronisation ; les traces restent sur l'appareil.

## 3. Compatibilité

Lecture tolérante : préfixes d'espaces de noms, CDATA, routes GPX, `Point`/`LineString` KML,
`Point`/`MultiPoint`/`LineString`/`MultiLineString` GeoJSON. **Non pris en charge :** KMZ, polygones.

## 4. Sécurité

Écriture : échappement XML strict, caractères interdits retirés. Lecture : analyseur maison sans entités
externes ni expansion de `DOCTYPE`, profondeur bornée.

## 5. Fichiers et tests

`lib/geo/{export,import,import-xml,xml,transfer-types}`, `state/import-plan`, `lib/files/transfer(.web)`,
`components/markers/transfer-panel`. Tests : `lib/geo/__tests__/import-export.test.ts`.
À vérifier sur appareil : feuille de partage et sélecteur de fichiers natifs.
