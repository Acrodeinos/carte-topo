import type { TileRef } from './tile-calculator';

/** Téléchargement par lots, borné et interruptible (stockage et réseau injectés). */
export interface TileSource {
  /** Lecture d'une tuile locale (cache, fichiers, plus tard une archive PMTiles). */
  read: (tile: TileRef) => Promise<ArrayBuffer | null>;
}
export interface TileStore extends TileSource {
  has: (tile: TileRef) => Promise<boolean>;
  write: (tile: TileRef, data: ArrayBuffer) => Promise<void>;
  remove: (tile: TileRef) => Promise<void>;
  clear: () => Promise<void>;
}
export interface TileResponse { status: number; data?: ArrayBuffer; retryAfterMs?: number }
export type DownloadStatus = 'complete' | 'paused' | 'quota' | 'interrupted';
export interface Progress { done: number; failed: number; bytes: number }

export interface DownloadOptions {
  tiles: Iterable<TileRef>;
  store: TileStore;
  fetchTile: (tile: TileRef) => Promise<TileResponse>;
  /** Octets encore autorisés. */
  quota: number;
  stopped: () => boolean;
  onProgress?: (p: Progress) => void;
  sleep?: (ms: number) => Promise<void>;
}

/** Plafond de requêtes simultanées (usage raisonnable des serveurs IGN). */
export const CONCURRENCY = 4;
const ATTEMPTS = 4;
/** Échecs consécutifs au-delà desquels on considère le réseau perdu. */
const MAX_FAILURES_IN_A_ROW = 12;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function downloadTiles(o: DownloadOptions): Promise<Progress & { status: DownloadStatus }> {
  const sleep = o.sleep ?? wait;
  const queue = o.tiles[Symbol.iterator]();
  const progress: Progress = { done: 0, failed: 0, bytes: 0 };
  let halt: DownloadStatus | null = null;
  let failuresInARow = 0;
  let backoffUntil = 0; // partagé : un 429 freine tous les téléchargements

  async function one(tile: TileRef): Promise<boolean> {
    if (await o.store.has(tile)) return true;
    for (let attempt = 1; attempt <= ATTEMPTS && !o.stopped(); attempt += 1) {
      const pause = backoffUntil - Date.now();
      if (pause > 0) await sleep(pause);
      const res = await o.fetchTile(tile).catch((): TileResponse => ({ status: 0 }));
      if (res.status === 200 && res.data) {
        if (progress.bytes + res.data.byteLength > o.quota) { halt = 'quota'; return false; }
        // Place réservée avant l'écriture : les téléchargements parallèles ne dépassent pas le quota
        progress.bytes += res.data.byteLength;
        await o.store.write(tile, res.data).catch((error: unknown) => {
          progress.bytes -= res.data!.byteLength;
          throw error;
        });
        return true;
      }
      // Hors couverture IGN : rien à stocker, la tuile est traitée
      if (res.status === 404 || res.status === 204 || res.status === 400) return true;
      const delay = res.retryAfterMs ?? 500 * 2 ** attempt;
      if (res.status === 429 || res.status === 503) backoffUntil = Date.now() + Math.min(delay, 60_000);
      else if (attempt < ATTEMPTS) await sleep(delay);
    }
    return false;
  }

  async function worker() {
    for (let next = queue.next(); !next.done; next = queue.next()) {
      const ok = await one(next.value).catch(() => false);
      if (o.stopped()) halt ??= 'paused';
      if (halt) return;
      if (ok) { progress.done += 1; failuresInARow = 0; }
      else { progress.failed += 1; failuresInARow += 1; }
      if (failuresInARow >= MAX_FAILURES_IN_A_ROW) { halt = 'interrupted'; return; }
      o.onProgress?.({ ...progress });
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { ...progress, status: halt ?? (progress.failed > 0 ? 'interrupted' : 'complete') };
}
