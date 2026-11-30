import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import { fetchMarkersSince, putMarker, removeMarker } from '@/lib/markers-api';
import type { TransferPoint } from '@/lib/geo/transfer-types';
import { readJson, StorageKeys, writeJson } from '@/lib/storage';
import { applyImport } from './import-plan';
import { ack, deleteLocal, markerList, mergeServer, putLocal, type Marker, type MarkersState } from './markers-store';

export type SyncStatus = 'idle' | 'syncing' | 'offline';

interface MarkersValue {
  markers: Marker[];
  pending: number;
  status: SyncStatus;
  save: (m: Omit<Marker, 'updatedAt'>) => void;
  remove: (id: string) => void;
  syncNow: () => void;
  importPoints: (points: TransferPoint[]) => { added: number; updated: number; kept: number };
}

const MarkersContext = createContext<MarkersValue | null>(null);
const EMPTY: MarkersState = { markers: {}, outbox: [] };
const MAX_OPS_PER_SYNC = 50; // boucle bornée

/** Repères : affichage immédiat (local-first), file hors ligne rejouée, synchro serveur périodique. */
export function MarkersProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<MarkersState>(EMPTY);
  const [status, setStatus] = useState<SyncStatus>('idle');
  const ref = useRef(state);
  const busy = useRef(false);
  const loaded = useRef(false);
  const again = useRef<() => void>(() => undefined);

  const commit = useCallback((next: MarkersState) => {
    ref.current = next;
    setState(next);
    void writeJson(StorageKeys.markers, next);
  }, []);

  const sync = useCallback(async () => {
    if (busy.current || !loaded.current) return;
    busy.current = true;
    setStatus('syncing');
    let ok = false;
    try {
      for (const op of ref.current.outbox.slice(0, MAX_OPS_PER_SYNC)) {
        const m = ref.current.markers[op.id];
        if (op.type === 'put' && m) await putMarker(m);
        else if (op.type === 'delete') await removeMarker(op.id, op.at);
        commit(ack(ref.current, op));
      }
      const since = await readJson<string | null>(StorageKeys.lastSync, null);
      const res = await fetchMarkersSince(since);
      commit(mergeServer(ref.current, res.items));
      await writeJson(StorageKeys.lastSync, res.serverTime);
      setStatus('idle');
      ok = true;
    } catch {
      setStatus('offline'); // données locales conservées, nouvel essai plus tard
    } finally {
      busy.current = false;
      // Actions faites pendant la synchro : on les envoie tout de suite (pas d'attente de 30 s)
      if (ok && ref.current.outbox.length > 0) setTimeout(() => again.current(), 300);
    }
  }, [commit]);

  useEffect(() => { again.current = () => void sync(); }, [sync]);

  useEffect(() => {
    readJson<MarkersState>(StorageKeys.markers, EMPTY).then((saved) => {
      loaded.current = true;
      commit({ markers: saved.markers ?? {}, outbox: saved.outbox ?? [] });
      void sync();
    });
    const timer = setInterval(() => void sync(), 30_000);
    return () => clearInterval(timer);
  }, [commit, sync]);

  const save = useCallback((m: Omit<Marker, 'updatedAt'>) => { commit(putLocal(ref.current, m)); void sync(); }, [commit, sync]);
  const remove = useCallback((id: string) => { commit(deleteLocal(ref.current, id)); void sync(); }, [commit, sync]);

  const importPoints = useCallback((points: TransferPoint[]) => {
    const { state: next, ...counts } = applyImport(ref.current, points);
    commit(next);
    void sync();
    return counts;
  }, [commit, sync]);

  const value = useMemo<MarkersValue>(() => ({
    markers: markerList(state), pending: state.outbox.length, status, save, remove, importPoints, syncNow: () => void sync(),
  }), [state, status, save, remove, importPoints, sync]);

  return <MarkersContext.Provider value={value}>{children}</MarkersContext.Provider>;
}

export function useMarkers(): MarkersValue {
  const ctx = useContext(MarkersContext);
  if (!ctx) throw new Error('useMarkers doit être utilisé dans <MarkersProvider>.');
  return ctx;
}
