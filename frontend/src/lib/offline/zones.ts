import type { LayerId } from '../ign-layers';
import type { DownloadStatus, TileStore } from './download';
import { countTiles, estimateBytes, tileKey, tiles, type Bounds, type LayerZooms } from './tile-calculator';

/** Zones téléchargées : définition, limites et purge. */
export interface Zone {
  id: string;
  name: string;
  bounds: Bounds;
  minZoom: number;
  maxZoom: number;
  layers: LayerId[];
  total: number;
  done: number;
  failed: number;
  bytes: number;
  status: DownloadStatus | 'downloading';
}
export type ZoneRequest = Pick<Zone, 'bounds' | 'minZoom' | 'maxZoom' | 'layers'>;

export const MAX_TILES_PER_ZONE = 20_000;
export const QUOTA_BYTES = 500_000_000;

export const usedBytes = (zones: Zone[]) => zones.reduce((sum, z) => sum + z.bytes, 0);

const pick = (ids: LayerId[], defs: LayerZooms[]) => defs.filter((d) => ids.includes(d.id));
export const zoneTiles = (z: ZoneRequest, defs: LayerZooms[]) => tiles(z.bounds, z.minZoom, z.maxZoom, pick(z.layers, defs));

/** Nombre exact de tuiles, poids estimé et raison d'un éventuel refus. */
export function planZone(request: ZoneRequest, defs: LayerZooms[], used: number) {
  const layers = pick(request.layers, defs);
  const total = countTiles(request.bounds, request.minZoom, request.maxZoom, layers);
  const bytes = estimateBytes(request.bounds, request.minZoom, request.maxZoom, layers);
  const refusal = request.minZoom > request.maxZoom ? 'Le zoom minimum dépasse le zoom maximum.'
    : total === 0 ? 'Aucune tuile : activez une couche ou élargissez les niveaux de zoom.'
      : total > MAX_TILES_PER_ZONE ? `Zone trop grande (maximum ${MAX_TILES_PER_ZONE} tuiles) : zoomez la carte ou réduisez le zoom maximum.`
        : used + bytes > QUOTA_BYTES ? 'Espace hors ligne insuffisant : supprimez une zone.'
          : null;
  return { total, bytes, refusal };
}

/** Supprime les tuiles d'une zone, sauf celles qu'une autre zone utilise aussi. */
export async function purgeZone(zone: Zone, others: Zone[], defs: LayerZooms[], store: TileStore) {
  const keep = new Set<string>();
  for (const other of others) for (const t of zoneTiles(other, defs)) keep.add(tileKey(t));
  for (const t of zoneTiles(zone, defs)) {
    if (!keep.has(tileKey(t))) await store.remove(t);
  }
}

/** Zoom maximal disponible par couche, d'après les zones qui contiennent au moins une tuile. */
export function offlineMaxZooms(zones: Zone[]): Partial<Record<LayerId, number>> {
  const out: Partial<Record<LayerId, number>> = {};
  for (const zone of zones) {
    if (zone.done === 0) continue;
    for (const layer of zone.layers) out[layer] = Math.max(out[layer] ?? 0, zone.maxZoom);
  }
  return out;
}
