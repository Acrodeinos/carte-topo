import type { ExpressionSpecification, GeoJSONSource, Map as MlMap } from 'maplibre-gl';

import { GRID_COLOR, GRID_WIDTH, TRACK_COLOR, TRACK_WIDTH, type MapOverlays } from './overlay-style';

/** Crée les couches au premier appel puis met seulement à jour données et opacité. */
export function syncWebOverlays(map: MlMap, { grid, tracks, opacity }: MapOverlays) {
  const layers = [
    { id: 'ct-grid', data: grid, color: GRID_COLOR, width: GRID_WIDTH as unknown as ExpressionSpecification },
    { id: 'ct-tracks', data: tracks, color: TRACK_COLOR, width: TRACK_WIDTH },
  ];
  for (const { id, data, color, width } of layers) {
    const source = map.getSource(id) as GeoJSONSource | undefined;
    if (source) source.setData(data);
    else {
      map.addSource(id, { type: 'geojson', data });
      map.addLayer({
        id, type: 'line', source: id,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': color, 'line-width': width },
      });
    }
    map.setPaintProperty(id, 'line-opacity', opacity);
  }
}
