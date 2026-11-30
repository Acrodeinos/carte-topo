/**
 * Logique pure (sans React ni réseau) des repères et de la file hors ligne.
 * Toute action locale est appliquée immédiatement puis mise en file (outbox) ;
 * le cycle de vie des opérations (envoi, conflit, reprise) est dans `outbox.ts`.
 */
export type MarkerKind = 'point' | 'rdv' | 'obs' | 'danger';

export interface Marker {
  id: string;
  legend: string;
  kind: MarkerKind;
  latitude: number;
  longitude: number;
  /** Mètres. */
  altitude?: number;
  description?: string;
  /** ISO 8601 — version du repère. */
  updatedAt: string;
}

/** Le serveur renvoie `null` pour les champs absents. */
export interface ServerMarker extends Omit<Marker, 'altitude' | 'description'> {
  altitude?: number | null;
  description?: string | null;
  deletedAt: string | null;
}

export interface OutboxOp {
  type: 'put' | 'delete';
  id: string;
  at: string;
  /** Version serveur modifiée (null : nouveau repère ; absent : file d'une ancienne version). */
  base?: string | null;
  /** Versions envoyées dont l'accusé de réception n'est pas arrivé. */
  sent?: string[];
  /** Absent : en attente d'envoi. */
  status?: 'conflict' | 'error';
  message?: string;
  /** Version serveur en cas de conflit (null : inconnue du serveur). */
  server?: ServerMarker | null;
}

export interface MarkersState {
  markers: Record<string, Marker>;
  outbox: OutboxOp[];
}

export const KIND_LABELS: Record<MarkerKind, string> = {
  point: 'Point', rdv: 'Rendez-vous', obs: 'Observation', danger: 'Danger',
};
export const KINDS = Object.keys(KIND_LABELS) as MarkerKind[];

/** UUID v4 (identifiant généré par l'appareil, rend la création idempotente). */
export function newId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Une seule opération par repère : la plus récente remplace, en gardant son origine et un conflit ouvert. */
function enqueue(state: MarkersState, type: OutboxOp['type'], id: string, at: string): OutboxOp[] {
  const prev = state.outbox.find((o) => o.id === id);
  const base = prev ? prev.base : (state.markers[id]?.updatedAt ?? null);
  const op: OutboxOp = { type, id, at, base, sent: prev?.sent };
  if (prev?.status === 'conflict') Object.assign(op, { status: prev.status, server: prev.server });
  return [...state.outbox.filter((o) => o.id !== id), op];
}

export function putLocal(state: MarkersState, m: Omit<Marker, 'updatedAt'>, now = new Date()): MarkersState {
  const marker: Marker = { ...m, legend: m.legend.trim().slice(0, 120) || 'Repère', updatedAt: now.toISOString() };
  return {
    markers: { ...state.markers, [marker.id]: marker },
    outbox: enqueue(state, 'put', marker.id, marker.updatedAt),
  };
}

export function deleteLocal(state: MarkersState, id: string, now = new Date()): MarkersState {
  const { [id]: _removed, ...rest } = state.markers;
  return { markers: rest, outbox: enqueue(state, 'delete', id, now.toISOString()) };
}

export function fromServer({ id, legend, kind, latitude, longitude, altitude, description, updatedAt }: ServerMarker): Marker {
  return {
    id, legend, kind, latitude, longitude, updatedAt,
    ...(altitude == null ? {} : { altitude }),
    ...(description == null ? {} : { description }),
  };
}

/**
 * Fusionne les changements serveur. Un repère avec une opération locale n'est jamais écrasé ;
 * un conflit ouvert reçoit la version serveur la plus fraîche.
 */
export function mergeServer(state: MarkersState, items: ServerMarker[]): MarkersState {
  const pending = new Map(state.outbox.map((o) => [o.id, o]));
  const markers = { ...state.markers };
  let outbox = state.outbox;
  for (const it of items) {
    const op = pending.get(it.id);
    if (op) {
      if (op.status === 'conflict') outbox = outbox.map((o) => (o.id === it.id ? { ...o, server: it } : o));
    } else if (it.deletedAt) delete markers[it.id];
    else markers[it.id] = fromServer(it);
  }
  return { markers, outbox };
}

/** Liste triée du plus récent au plus ancien. */
export const markerList = (s: MarkersState): Marker[] =>
  Object.values(s.markers).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
