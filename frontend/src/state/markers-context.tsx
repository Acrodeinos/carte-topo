import { createContext, useCallback, useContext, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import type { TransferPoint } from '@/lib/geo/transfer-types';
import { StorageKeys, writeJson } from '@/lib/storage';
import { applyImport } from './import-plan';
import { deleteLocal, markerList, putLocal, type Marker, type MarkersState, type OutboxOp } from './markers-store';
import { resolveConflict, retryErrors, syncStateOf, type SyncState } from './outbox';
import { useSync, type SyncStatus } from './use-sync';

export type { SyncStatus };

interface MarkersValue {
  markers: Marker[];
  pending: number;
  /** Opérations en conflit avec le serveur, à arbitrer. */
  conflicts: { op: OutboxOp; local?: Marker }[];
  /** Envois refusés par le serveur (réessayés par `syncNow`). */
  errors: number;
  status: SyncStatus;
  stateOf: (id: string) => SyncState;
  save: (m: Omit<Marker, 'updatedAt'>) => void;
  remove: (id: string) => void;
  resolve: (id: string, choice: 'local' | 'server') => void;
  syncNow: () => void;
  importPoints: (points: TransferPoint[]) => { added: number; updated: number; kept: number };
}

const MarkersContext = createContext<MarkersValue | null>(null);
const EMPTY: MarkersState = { markers: {}, outbox: [] };

/** Repères local-first : affichage immédiat, journal d'opérations rejoué, conflits explicites. */
export function MarkersProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<MarkersState>(EMPTY);
  const ref = useRef(state);
  const persist = useRef(false);

  // Repères et file sont écrits ensemble, dans une seule clé : jamais l'un sans l'autre
  const commit = useCallback((next: MarkersState) => {
    ref.current = next;
    setState(next);
    if (persist.current) void writeJson(StorageKeys.markers, next);
  }, []);
  const commitLoaded = useCallback((next: MarkersState) => { persist.current = true; commit(next); }, [commit]);
  const { status, sync } = useSync(ref, commitLoaded, commit);

  const apply = useCallback((next: MarkersState) => { commit(next); void sync(); }, [commit, sync]);
  const save = useCallback((m: Omit<Marker, 'updatedAt'>) => apply(putLocal(ref.current, m)), [apply]);
  const remove = useCallback((id: string) => apply(deleteLocal(ref.current, id)), [apply]);
  const resolve = useCallback((id: string, choice: 'local' | 'server') => apply(resolveConflict(ref.current, id, choice)), [apply]);
  const syncNow = useCallback(() => apply(retryErrors(ref.current)), [apply]);
  const importPoints = useCallback((points: TransferPoint[]) => {
    const { state: next, ...counts } = applyImport(ref.current, points);
    apply(next);
    return counts;
  }, [apply]);

  const value = useMemo<MarkersValue>(() => ({
    markers: markerList(state),
    pending: state.outbox.filter((o) => !o.status).length,
    conflicts: state.outbox.filter((o) => o.status === 'conflict').map((op) => ({ op, local: state.markers[op.id] })),
    errors: state.outbox.filter((o) => o.status === 'error').length,
    stateOf: (id) => syncStateOf(state, id),
    status, save, remove, resolve, syncNow, importPoints,
  }), [state, status, save, remove, resolve, syncNow, importPoints]);

  return <MarkersContext.Provider value={value}>{children}</MarkersContext.Provider>;
}

export function useMarkers(): MarkersValue {
  const ctx = useContext(MarkersContext);
  if (!ctx) throw new Error('useMarkers doit être utilisé dans <MarkersProvider>.');
  return ctx;
}
