import type { LayerId } from '@/lib/ign-layers';
import { remoteTileUrl } from '@/lib/offline/fetch-tile';
import { offlineSupported, tileStore } from '@/lib/offline/tile-store';

/** Tuiles Web « cache d'abord » : zone téléchargée servie sans réseau, sinon requête IGN. */
const SCHEME = 'cartetopo';
export const cachedTileTemplate = (layer: LayerId) => `${SCHEME}://${layer}/{z}/{x}/{y}`;

let registered = false;

export function registerTileProtocol(ml: typeof import('maplibre-gl')) {
  if (registered) return;
  registered = true;
  ml.addProtocol(SCHEME, async ({ url }, abort) => {
    const [layer, z, x, y] = url.slice(SCHEME.length + 3).split('/');
    const tile = { layer: layer as LayerId, z: Number(z), x: Number(x), y: Number(y) };
    if (offlineSupported) {
      const local = await tileStore.read(tile).catch(() => null);
      if (local) return { data: local };
    }
    const res = await fetch(remoteTileUrl(tile), { signal: abort.signal });
    if (!res.ok) throw new Error(`Tuile ${url} : HTTP ${res.status}`);
    return { data: await res.arrayBuffer() };
  });
}
