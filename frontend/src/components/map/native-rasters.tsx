import { RasterLayer, RasterSource } from '@maplibre/maplibre-react-native';

import { layerDef, tileUrl } from '@/lib/ign-layers';
import { localTileTemplate } from '@/lib/offline/tile-store';
import type { TopoMapProps } from './map-types';

/** Couches IGN de la carte native, du bas vers le haut ; fichiers locaux quand le réseau est perdu. */
export function NativeRasters({ layers, offline }: Pick<TopoMapProps, 'layers' | 'offline'>) {
  return [...layers].reverse().filter((l) => l.on && l.opacity > 0).map((l) => {
    const def = layerDef(l.id);
    // Hors ligne : tuiles téléchargées, agrandies au-delà du dernier niveau disponible
    const localMax = offline?.[l.id];
    const local = localMax !== undefined && localTileTemplate ? localTileTemplate(l.id) : null;
    const key = `ign-${l.id}${local ? '-local' : ''}`;
    return (
      <RasterSource key={key} id={key} tileUrlTemplates={[local ?? tileUrl(def)]} tileSize={256}
        minZoomLevel={def.minZoom} maxZoomLevel={local ? localMax : def.maxZoom}>
        <RasterLayer id={`${key}-layer`} style={{ rasterOpacity: l.opacity }} />
      </RasterSource>
    );
  });
}
