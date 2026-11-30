import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import { LAYERS } from '@/lib/ign-layers';
import { downloadTiles } from '@/lib/offline/download';
import { fetchTile } from '@/lib/offline/fetch-tile';
import { tileStore } from '@/lib/offline/tile-store';
import { planZone, purgeZone, QUOTA_BYTES, usedBytes, zoneTiles, type Zone, type ZoneRequest } from '@/lib/offline/zones';
import { readJson, StorageKeys, writeJson } from '@/lib/storage';
import { newId } from './markers-store';

/** Zones hors ligne : un téléchargement à la fois par zone, pause, reprise et purge. */
interface OfflineValue {
  zones: Zone[];
  start: (name: string, request: ZoneRequest) => void;
  pause: (id: string) => void;
  resume: (id: string) => void;
  remove: (id: string) => Promise<void>;
}

const OfflineContext = createContext<OfflineValue | null>(null);

export function OfflineProvider({ children }: PropsWithChildren) {
  const [zones, setZones] = useState<Zone[]>([]);
  const ref = useRef(zones);
  /** Téléchargements en cours, un par zone. */
  const jobs = useRef(new Map<string, { stopped: boolean; done?: Promise<void> }>());

  const commit = useCallback((next: Zone[], persist = true) => {
    ref.current = next;
    setZones(next);
    if (persist) void writeJson(StorageKeys.zones, next);
  }, []);
  const patch = useCallback((id: string, change: Partial<Zone>, persist = true) =>
    commit(ref.current.map((z) => (z.id === id ? { ...z, ...change } : z)), persist), [commit]);

  const run = useCallback((zone: Zone) => {
    const previous = jobs.current.get(zone.id);
    if (previous && !previous.stopped) return;
    const job: { stopped: boolean; done?: Promise<void> } = { stopped: false };
    jobs.current.set(zone.id, job);
    patch(zone.id, { status: 'downloading' });
    job.done = (async () => {
      await previous?.done;
      // Les tuiles déjà présentes sont sautées : les octets s'ajoutent au total précédent
      const before = ref.current.find((z) => z.id === zone.id)?.bytes ?? 0;
      try {
        const result = await downloadTiles({
          tiles: zoneTiles(zone, LAYERS), store: tileStore, fetchTile,
          quota: QUOTA_BYTES - usedBytes(ref.current),
          stopped: () => job.stopped,
          onProgress: ({ done, failed, bytes }) => {
            if (!job.stopped) patch(zone.id, { done, failed, bytes: before + bytes }, done % 25 === 0);
          },
        });
        if (jobs.current.get(zone.id) === job) patch(zone.id, { ...result, bytes: before + result.bytes });
      } catch {
        patch(zone.id, { status: 'interrupted' });
      } finally {
        job.stopped = true;
      }
    })();
  }, [patch]);

  useEffect(() => {
    void readJson<Zone[]>(StorageKeys.zones, []).then((saved) => {
      // Un téléchargement coupé par la fermeture de l'app peut être repris
      const restored = saved.map((z) => (z.status === 'downloading' ? { ...z, status: 'paused' as const } : z));
      commit([...restored, ...ref.current], false);
    });
  }, [commit]);

  const start = useCallback((name: string, request: ZoneRequest) => {
    const { total, refusal } = planZone(request, LAYERS, usedBytes(ref.current));
    if (refusal) return;
    const zone: Zone = {
      ...request, id: newId(), name: name.trim().slice(0, 60) || 'Zone', total, done: 0, failed: 0, bytes: 0, status: 'paused',
    };
    commit([zone, ...ref.current]);
    run(zone);
  }, [commit, run]);

  const stop = useCallback((id: string) => {
    const job = jobs.current.get(id);
    if (job) job.stopped = true;
    return job?.done;
  }, []);
  const pause = useCallback((id: string) => { void stop(id); patch(id, { status: 'paused' }); }, [stop, patch]);
  const resume = useCallback((id: string) => {
    const zone = ref.current.find((z) => z.id === id);
    if (zone) run(zone);
  }, [run]);
  const remove = useCallback(async (id: string) => {
    const zone = ref.current.find((z) => z.id === id);
    if (!zone) return;
    const stopping = stop(id);
    const others = ref.current.filter((z) => z.id !== id);
    commit(others);
    await stopping; // aucune écriture tardive après la purge
    if (others.length === 0) await tileStore.clear();
    else await purgeZone(zone, others, LAYERS, tileStore);
  }, [commit, stop]);

  const value = useMemo(() => ({ zones, start, pause, resume, remove }), [zones, start, pause, resume, remove]);
  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}

export function useOffline(): OfflineValue {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error('useOffline doit être utilisé dans <OfflineProvider>.');
  return ctx;
}
