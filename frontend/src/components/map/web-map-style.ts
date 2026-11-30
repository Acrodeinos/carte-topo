import type { StyleSpecification } from 'maplibre-gl';

import { LAYERS, type LayerSetting } from '@/lib/ign-layers';
import { cachedTileTemplate } from './tile-protocol.web';

/**
 * Style maplibre-gl (Web) : une source raster IGN par couche, empilées du bas vers le haut.
 * L'état initial (visibilité/opacité) est posé dès la création, pas seulement après « load ».
 */
export function buildWebStyle(settings: LayerSetting[]): StyleSpecification {
  const bottomToTop = [...LAYERS].reverse();
  return {
    version: 8,
    sources: Object.fromEntries(bottomToTop.map((d) => [d.id, {
      type: 'raster' as const, tiles: [cachedTileTemplate(d.id)], tileSize: 256, minzoom: d.minZoom, maxzoom: d.maxZoom,
    }])),
    layers: [
      { id: 'fond', type: 'background', paint: { 'background-color': '#eef0f4' } },
      ...bottomToTop.map((d) => {
        const s = settings.find((l) => l.id === d.id);
        const visible = !!s && s.on && s.opacity > 0;
        return {
          id: d.id, type: 'raster' as const, source: d.id,
          layout: { visibility: visible ? ('visible' as const) : ('none' as const) },
          paint: { 'raster-opacity': s?.opacity ?? 1 },
        };
      }),
    ],
  };
}
