import { layerDef, tileUrl } from '../ign-layers';
import type { TileResponse } from './download';
import type { TileRef } from './tile-calculator';

export const remoteTileUrl = ({ layer, z, x, y }: TileRef) =>
  tileUrl(layerDef(layer)).replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));

/** Requête d'une tuile IGN, bornée à 15 s ; `Retry-After` remonté au téléchargeur. */
export async function fetchTile(tile: TileRef): Promise<TileResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch(remoteTileUrl(tile), { signal: controller.signal });
    const seconds = Number(res.headers.get('retry-after'));
    return {
      status: res.status,
      data: res.ok ? await res.arrayBuffer() : undefined,
      retryAfterMs: seconds > 0 ? seconds * 1000 : undefined,
    };
  } finally {
    clearTimeout(timer);
  }
}
