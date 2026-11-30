# `components/map/` — carte IGN

- `topo-map.tsx` (natif) et `topo-map.web.tsx` (Web) partagent les propriétés de `map-types.ts`.
- Natif : `native-rasters` (couches IGN, repli local), `native-overlays` (grille, traces).
- Web : `web-map-style`, `tile-protocol.web` (cache d'abord), `web-overlays`, `web-markers`.
- Habillage : `coord-strip`, `crosshair`, `map-tools`, `search-bar`, `scale-bar`, `map-bottom`, `marker-pin`.
- Emprise limitée à la France métropolitaine et à la Corse, zoom 5 à 19,5.
