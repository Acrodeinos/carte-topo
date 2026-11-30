import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CONCURRENCY, downloadTiles, type DownloadOptions, type TileStore } from '../download';
import { tileKey, tiles, type TileRef } from '../tile-calculator';
import { offlineMaxZooms, planZone, purgeZone, type Zone } from '../zones';

const LIST: TileRef[] = Array.from({ length: 30 }, (_, x) => ({ layer: 'plan', z: 10, x, y: 0 }));

function memory() {
  const data = new Map<string, number>();
  const store: TileStore = {
    read: async () => null,
    has: async (t) => data.has(tileKey(t)),
    write: async (t, d) => { data.set(tileKey(t), d.byteLength); },
    remove: async (t) => { data.delete(tileKey(t)); },
    clear: async () => data.clear(),
  };
  return { data, store };
}

const run = (patch: Partial<DownloadOptions>) => downloadTiles({
  tiles: LIST, store: memory().store, quota: 1_000_000, stopped: () => false, sleep: async () => undefined,
  fetchTile: async () => ({ status: 200, data: new ArrayBuffer(100) }), ...patch,
});

describe('téléchargement par lots', () => {
  it(`jamais plus de ${CONCURRENCY} requêtes simultanées`, async () => {
    let active = 0, peak = 0;
    const result = await run({
      fetchTile: async () => {
        peak = Math.max(peak, (active += 1));
        await new Promise((r) => setImmediate(r));
        active -= 1;
        return { status: 200, data: new ArrayBuffer(100) };
      },
    });
    assert.equal(peak, CONCURRENCY);
    assert.deepEqual(result, { done: 30, failed: 0, bytes: 3000, status: 'complete' });
  });

  it('pause puis reprise sans retélécharger', async () => {
    const { store, data } = memory();
    let calls = 0;
    const fetchTile = async () => { calls += 1; return { status: 200, data: new ArrayBuffer(10) }; };
    const first = await run({ store, fetchTile, stopped: () => calls >= 8 });
    assert.equal(first.status, 'paused');
    assert.ok(data.size < 30);
    const second = await run({ store, fetchTile });
    assert.equal(second.status, 'complete');
    assert.equal(second.done, 30);
    assert.equal(calls, 30);
  });

  it('réessaie après un 429 et ignore les tuiles hors couverture', async () => {
    let first = true;
    const waits: number[] = [];
    const result = await run({
      sleep: async (ms) => { waits.push(ms); },
      fetchTile: async (t) => {
        if (first) { first = false; return { status: 429, retryAfterMs: 2000 }; }
        return t.x === 5 ? { status: 404 } : { status: 200, data: new ArrayBuffer(1) };
      },
    });
    assert.deepEqual([result.status, result.done, result.failed], ['complete', 30, 0]);
    assert.ok(waits.some((ms) => ms > 1000 && ms <= 2000));
  });

  it('s’arrête quand le quota est atteint', async () => {
    const result = await run({ quota: 550 });
    assert.equal(result.status, 'quota');
    assert.ok(result.bytes <= 550);
  });

  it('constate la perte du réseau sans insister sur toute la zone', async () => {
    let calls = 0;
    const result = await run({ fetchTile: async () => { calls += 1; throw new Error('hors ligne'); } });
    assert.equal(result.status, 'interrupted');
    assert.ok(result.failed < 30 && calls <= 4 * 30);
  });
});

describe('zones', () => {
  const bounds = { west: 7.3, south: 48.05, east: 7.4, north: 48.1 };
  const DEFS = [{ id: 'plan' as const, minZoom: 0, maxZoom: 19 }];
  const zone: Zone = { id: 'a', name: 'A', bounds, minZoom: 10, maxZoom: 12, layers: ['plan'], total: 3, done: 3, failed: 0, bytes: 3, status: 'complete' };

  it('refuse les zones vides, trop grandes ou au-delà du quota', () => {
    assert.equal(planZone(zone, DEFS, 0).refusal, null);
    assert.match(planZone({ ...zone, layers: [] }, DEFS, 0).refusal!, /Aucune tuile/);
    assert.match(planZone({ ...zone, maxZoom: 19 }, DEFS, 0).refusal!, /trop grande/);
    assert.match(planZone(zone, DEFS, 500_000_000).refusal!, /insuffisant/);
    assert.match(planZone({ ...zone, minZoom: 13 }, DEFS, 0).refusal!, /minimum/);
  });

  it('purge sans retirer les tuiles partagées, et indique les niveaux disponibles', async () => {
    const { store, data } = memory();
    const wide: Zone = { ...zone, id: 'b', maxZoom: 14 };
    for (const t of tiles(bounds, 10, 14, DEFS)) data.set(tileKey(t), 1);
    const before = data.size;
    await purgeZone(wide, [zone], DEFS, store);
    assert.ok(data.size < before);
    for (const t of tiles(bounds, 10, 12, DEFS)) assert.ok(data.has(tileKey(t)));
    assert.deepEqual(offlineMaxZooms([zone, wide, { ...wide, maxZoom: 18, done: 0 }]), { plan: 14 });
  });
});
