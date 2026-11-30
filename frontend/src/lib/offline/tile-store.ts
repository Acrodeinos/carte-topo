import { Directory, File, Paths } from 'expo-file-system';

import type { TileStore } from './download';
import type { TileRef } from './tile-calculator';

/** Stockage iOS / Android : un fichier par tuile dans le dossier de documents de l'app. */
const root = () => new Directory(Paths.document, 'tiles');
const file = ({ layer, z, x, y }: TileRef) => new File(root(), layer, String(z), String(x), `${y}.tile`);

export const offlineSupported = true;

export const tileStore: TileStore = {
  async read(tile) {
    const f = file(tile);
    return f.exists ? f.arrayBuffer() : null;
  },
  async has(tile) {
    return file(tile).exists;
  },
  async write(tile, data) {
    const f = file(tile);
    f.parentDirectory.create({ intermediates: true, idempotent: true });
    f.create({ overwrite: true });
    f.write(new Uint8Array(data));
  },
  async remove(tile) {
    const f = file(tile);
    if (f.exists) f.delete();
  },
  async clear() {
    const dir = root();
    if (dir.exists) dir.delete();
  },
};

/** Gabarit `file://…/{z}/{x}/{y}` lu directement par MapLibre natif. */
export const localTileTemplate: ((layer: string) => string) | null =
  (layer) => `${root().uri.replace(/\/$/, '')}/${layer}/{z}/{x}/{y}.tile`;
