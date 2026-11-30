# `components/map/` — Carte IGN

- `topo-map.tsx` (iOS/Android, `@maplibre/maplibre-react-native`) et `topo-map.web.tsx` (Web, `maplibre-gl` importé à la demande pour le rendu statique) partagent les props de `map-types.ts`.
- Tuiles raster IGN (`lib/ign-layers.ts`), emprise limitée à la France + Corse, zoom 5 → 19,5, pincer à 2 doigts.
- `coord-strip`, `crosshair`, `map-tools` (pin / nord / France), `search-bar` (MGRS hors ligne + géocodeur IGN), `map-bottom` (fiche repère, « Ma position »), `marker-pin`.
- MapLibre natif nécessite une build de développement (`npx expo run:ios|android` ou EAS), pas Expo Go.
