import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { AppState, Platform } from 'react-native';

import { markersApi } from '@/lib/markers-api';
import { readJson, StorageKeys, writeJson } from '@/lib/storage';
import type { MarkersState } from './markers-store';
import { restoreState } from './outbox';
import { runSync } from './sync-engine';

export type SyncStatus = 'idle' | 'syncing' | 'offline';

/**
 * Relit l'état enregistré puis synchronise : au démarrage, après chaque action, toutes les 30 s,
 * au retour au premier plan et dès que le navigateur retrouve le réseau.
 */
export function useSync(ref: RefObject<MarkersState>, restore: (saved: MarkersState) => void, commit: (next: MarkersState) => void) {
  const [status, setStatus] = useState<SyncStatus>('idle');
  const busy = useRef(false);
  const loaded = useRef(false);
  const again = useRef<() => void>(() => undefined);

  const sync = useCallback(async () => {
    if (busy.current || !loaded.current) return;
    busy.current = true;
    setStatus('syncing');
    let ok = false;
    try {
      await runSync({
        get: () => ref.current,
        commit,
        api: markersApi,
        readCursor: () => readJson<string | null>(StorageKeys.lastSync, null),
        writeCursor: (since) => writeJson(StorageKeys.lastSync, since),
      });
      setStatus('idle');
      ok = true;
    } catch {
      setStatus('offline'); // données et file conservées, nouvel essai plus tard
    } finally {
      busy.current = false;
      // Actions faites pendant la synchro : on les envoie tout de suite
      if (ok && ref.current.outbox.some((o) => !o.status)) setTimeout(() => again.current(), 300);
    }
  }, [ref, commit]);

  useEffect(() => { again.current = () => void sync(); }, [sync]);

  useEffect(() => {
    void readJson<MarkersState | null>(StorageKeys.markers, null).then((saved) => {
      loaded.current = true;
      restore(restoreState(saved, ref.current));
      void sync();
    });
    const timer = setInterval(() => void sync(), 30_000);
    const foreground = AppState.addEventListener('change', (s) => { if (s === 'active') void sync(); });
    const online = () => void sync();
    if (Platform.OS === 'web') window.addEventListener('online', online);
    return () => {
      clearInterval(timer);
      foreground.remove();
      if (Platform.OS === 'web') window.removeEventListener('online', online);
    };
  }, [ref, restore, sync]);

  return { status, sync };
}
