import { useCallback, useRef, type RefObject } from 'react';

import { LAYERS } from '@/lib/ign-layers';
import { downloadTiles } from '@/lib/offline/download';
import { fetchTile } from '@/lib/offline/fetch-tile';
import { tileStore } from '@/lib/offline/tile-store';
import { QUOTA_BYTES, usedBytes, zoneTiles, type Zone } from '@/lib/offline/zones';

interface Job { stopped: boolean; done?: Promise<void> }
type Patch = (id: string, change: Partial<Zone>, persist?: boolean) => void;

/** Téléchargements en cours, un par zone : lancement et arrêt. */
export function useZoneJobs(zones: RefObject<Zone[]>, patch: Patch) {
  const jobs = useRef(new Map<string, Job>());

  const run = useCallback((zone: Zone) => {
    const previous = jobs.current.get(zone.id);
    if (previous && !previous.stopped) return;
    const job: Job = { stopped: false };
    jobs.current.set(zone.id, job);
    patch(zone.id, { status: 'downloading' });
    job.done = (async () => {
      await previous?.done;
      // Les tuiles déjà présentes sont sautées : les octets s'ajoutent au total précédent
      const before = zones.current.find((z) => z.id === zone.id)?.bytes ?? 0;
      try {
        const result = await downloadTiles({
          tiles: zoneTiles(zone, LAYERS), store: tileStore, fetchTile,
          quota: QUOTA_BYTES - usedBytes(zones.current),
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
  }, [zones, patch]);

  /** La promesse se résout quand plus aucune tuile ne sera écrite. */
  const stop = useCallback((id: string) => {
    const job = jobs.current.get(id);
    if (job) job.stopped = true;
    return job?.done;
  }, []);

  return { run, stop };
}
