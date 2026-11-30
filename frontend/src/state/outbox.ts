import { fromServer, type MarkersState, type OutboxOp, type ServerMarker } from './markers-store';

/** Cycle de vie des opérations en file : envoi, accusé, conflit, refus, reprise (logique pure). */
export type SyncState = 'synced' | 'pending' | 'conflict' | 'error';
const MAX_SENT = 19;

export const syncStateOf = (state: MarkersState, id: string): SyncState => {
  const op = state.outbox.find((o) => o.id === id);
  return op ? (op.status ?? 'pending') : 'synced';
};

/** Versions serveur que l'appareil reconnaît comme siennes ; undefined pour une ancienne file. */
export const knownVersions = (op: OutboxOp): string[] | undefined =>
  op.base === undefined ? undefined : [op.base, ...(op.sent ?? [])].filter((v): v is string => !!v);

const patch = (state: MarkersState, id: string, change: (op: OutboxOp) => OutboxOp): MarkersState =>
  ({ ...state, outbox: state.outbox.map((o) => (o.id === id ? change(o) : o)) });

export const markSent = (state: MarkersState, op: OutboxOp) =>
  patch(state, op.id, (o) => ({ ...o, sent: [...(o.sent ?? []), op.at].slice(-MAX_SENT) }));

function applyServer(state: MarkersState, id: string, item: ServerMarker | null): MarkersState {
  const markers = { ...state.markers };
  if (item && !item.deletedAt) markers[id] = fromServer(item);
  else delete markers[id];
  return { markers, outbox: state.outbox.filter((o) => o.id !== id) };
}

/** Envoi accepté. Si le repère a été modifié pendant la requête, la nouvelle opération repart de la version serveur. */
export function confirm(state: MarkersState, op: OutboxOp, item: ServerMarker | null): MarkersState {
  const current = state.outbox.find((o) => o.id === op.id);
  if (!current) return state;
  if (current.at !== op.at) return patch(state, op.id, (o) => ({ ...o, base: item?.updatedAt ?? null, sent: [] }));
  if (op.type === 'put' && !item) return { ...state, outbox: state.outbox.filter((o) => o.id !== op.id) };
  return applyServer(state, op.id, item);
}

export const markConflict = (state: MarkersState, id: string, server: ServerMarker | null) =>
  patch(state, id, (o) => ({ ...o, status: 'conflict', server }));

export const markError = (state: MarkersState, op: OutboxOp, message: string) =>
  patch(state, op.id, (o) => (o.at === op.at ? { ...o, status: 'error', message } : o));

export const retryErrors = (state: MarkersState): MarkersState =>
  ({ ...state, outbox: state.outbox.map((o) => (o.status === 'error' ? { ...o, status: undefined, message: undefined } : o)) });

/** `local` : réimposer ma version ; `server` : abandonner ma modification. */
export function resolveConflict(state: MarkersState, id: string, choice: 'local' | 'server', now = new Date()): MarkersState {
  const op = state.outbox.find((o) => o.id === id);
  if (op?.status !== 'conflict') return state;
  if (choice === 'server') return applyServer(state, id, op.server ?? null);
  const after = op.server ? Date.parse(op.server.updatedAt) + 1 : 0;
  const at = new Date(Math.max(now.getTime(), after)).toISOString();
  const marker = state.markers[id];
  const markers = op.type === 'put' && marker ? { ...state.markers, [id]: { ...marker, updatedAt: at } } : state.markers;
  const retry: OutboxOp = { type: op.type, id, at, base: op.server?.updatedAt ?? null, sent: [] };
  return { markers, outbox: state.outbox.map((o) => (o.id === id ? retry : o)) };
}

/** Relit un état enregistré (y compris par une version antérieure) sans perdre les saisies faites entre-temps. */
export function restoreState(saved: Partial<MarkersState> | null, current: MarkersState): MarkersState {
  const touched = new Set(current.outbox.map((o) => o.id));
  const markers = { ...(saved?.markers ?? {}) };
  for (const id of touched) delete markers[id];
  return {
    markers: { ...markers, ...current.markers },
    outbox: [...(saved?.outbox ?? []).filter((o) => !touched.has(o.id)), ...current.outbox],
  };
}
