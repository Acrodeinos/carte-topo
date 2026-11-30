import type { LayerId } from '../ign-layers';

/** Calcul des tuiles Web Mercator (schéma XYZ / WMTS PM) d'une zone, et estimation de leur poids. */
export interface Bounds { west: number; south: number; east: number; north: number }
export interface TileRef { layer: LayerId; z: number; x: number; y: number }
export interface LayerZooms { id: LayerId; minZoom: number; maxZoom: number }

const MAX_LAT = 85.0511287798;
const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

export const lonToX = (lon: number, z: number) => clamp(Math.floor(((lon + 180) / 360) * 2 ** z), 0, 2 ** z - 1);

export function latToY(lat: number, z: number): number {
  const rad = (clamp(lat, -MAX_LAT, MAX_LAT) * Math.PI) / 180;
  return clamp(Math.floor(((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * 2 ** z), 0, 2 ** z - 1);
}

/** Colonnes et lignes (bornes incluses) couvrant la zone au niveau z. */
export function tileRange(b: Bounds, z: number) {
  return { x0: lonToX(b.west, z), x1: lonToX(b.east, z), y0: latToY(b.north, z), y1: latToY(b.south, z) };
}

/** Niveaux réellement téléchargeables pour une couche (intersection avec ses échelles IGN). */
const zoomsOf = (layer: LayerZooms, minZoom: number, maxZoom: number) =>
  ({ from: Math.max(minZoom, layer.minZoom), to: Math.min(maxZoom, layer.maxZoom) });

export function countTiles(b: Bounds, minZoom: number, maxZoom: number, layers: LayerZooms[]): number {
  let total = 0;
  for (const layer of layers) {
    const { from, to } = zoomsOf(layer, minZoom, maxZoom);
    for (let z = from; z <= to; z += 1) {
      const r = tileRange(b, z);
      total += (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1);
    }
  }
  return total;
}

/** Tuiles de la zone, des niveaux les plus larges aux plus fins (utile dès les premières). */
export function* tiles(b: Bounds, minZoom: number, maxZoom: number, layers: LayerZooms[]): Generator<TileRef> {
  for (let z = minZoom; z <= maxZoom; z += 1) {
    for (const layer of layers) {
      const { from, to } = zoomsOf(layer, minZoom, maxZoom);
      if (z < from || z > to) continue;
      const r = tileRange(b, z);
      for (let x = r.x0; x <= r.x1; x += 1) {
        for (let y = r.y0; y <= r.y1; y += 1) yield { layer: layer.id, z, x, y };
      }
    }
  }
}

/**
 * Poids moyens indicatifs d'une tuile IGN 256 px (octets), relevés en zone urbaine (Colmar) pour le plan,
 * le relief et le cadastre : l'estimation reste approximative et plutôt haute à la campagne.
 */
export const AVG_TILE_BYTES: Record<LayerId, number> = {
  plan: 60_000, ortho: 25_000, lidar: 75_000, cadastre: 30_000, contours: 20_000,
};

export const estimateBytes = (b: Bounds, minZoom: number, maxZoom: number, layers: LayerZooms[]) =>
  layers.reduce((sum, l) => sum + countTiles(b, minZoom, maxZoom, [l]) * AVG_TILE_BYTES[l.id], 0);

export const tileKey = (t: TileRef) => `${t.layer}/${t.z}/${t.x}/${t.y}`;

/** Largeur et hauteur de la zone en kilomètres. */
export function boundsSizeKm(b: Bounds) {
  const mid = (((b.north + b.south) / 2) * Math.PI) / 180;
  return { width: (b.east - b.west) * 111.32 * Math.cos(mid), height: (b.north - b.south) * 111.13 };
}

export const formatBytes = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.ceil(bytes / 1000)} Ko` : `${(bytes / 1_000_000).toFixed(bytes < 10_000_000 ? 1 : 0).replace('.', ',')} Mo`;
