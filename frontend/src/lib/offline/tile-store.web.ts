import type { TileStore } from './download';
import { tileKey, type TileRef } from './tile-calculator';

/** Stockage Web : Cache Storage du navigateur (contexte sécurisé : https ou localhost). */
const CACHE = 'cartetopo-tiles-v1';
const url = (t: TileRef) => `https://tiles.carte-topo.invalid/${tileKey(t)}`;
const open = () => caches.open(CACHE);

export const offlineSupported = typeof caches !== 'undefined';

export const tileStore: TileStore = {
  async read(tile) {
    if (!offlineSupported) return null;
    const hit = await (await open()).match(url(tile));
    return hit ? hit.arrayBuffer() : null;
  },
  async has(tile) {
    return !!(await (await open()).match(url(tile)));
  },
  async write(tile, data) {
    await (await open()).put(url(tile), new Response(data));
  },
  async remove(tile) {
    await (await open()).delete(url(tile));
  },
  async clear() {
    await caches.delete(CACHE);
  },
};

/** Sur le Web, le repli local est automatique (protocole de tuiles) : pas de gabarit fichier. */
export const localTileTemplate: ((layer: string) => string) | null = null;
