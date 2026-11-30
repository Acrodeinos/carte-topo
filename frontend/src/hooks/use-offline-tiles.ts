import { useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { fetchTile } from '@/lib/offline/fetch-tile';
import { offlineMaxZooms } from '@/lib/offline/zones';
import { useOffline } from '@/state/offline-context';

const PROBE = { layer: 'plan', z: 5, x: 16, y: 11 } as const;
const PERIOD_MS = 20_000;

/**
 * Natif : quand l'IGN ne répond plus et qu'une zone est téléchargée, renvoie les niveaux locaux.
 * Web : toujours null, le protocole de tuiles lit déjà le cache en premier.
 */
export function useOfflineTiles() {
  const { zones } = useOffline();
  const [unreachable, setUnreachable] = useState(false);
  const local = useMemo(() => offlineMaxZooms(zones), [zones]);
  const watch = Platform.OS !== 'web' && Object.keys(local).length > 0;

  useEffect(() => {
    if (!watch) return;
    let alive = true;
    const probe = () => fetchTile(PROBE)
      .then((r) => { if (alive) setUnreachable(r.status >= 500); })
      .catch(() => { if (alive) setUnreachable(true); });
    void probe();
    const timer = setInterval(probe, PERIOD_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [watch]);

  return watch && unreachable ? local : null;
}
