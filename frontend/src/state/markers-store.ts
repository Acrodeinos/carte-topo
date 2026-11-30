/**
 * Logique pure (sans React ni réseau) des repères et de la file hors ligne.
 * Toute action locale est appliquée immédiatement puis mise en file (outbox) ;
 * la file est rejouée à la reconnexion, de façon idempotente (PUT par id, DELETE logique).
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
  /** ISO 8601 — sert d'arbitre « dernière écriture gagnante » côté serveur. */
  updatedAt: string;
}

export interface OutboxOp { type: 'put' | 'delete'; id: string; at: string }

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

/** Une seule opération en attente par repère : la plus récente remplace les précédentes. */
function enqueue(outbox: OutboxOp[], op: OutboxOp): OutboxOp[] {
  return [...outbox.filter((o) => o.id !== op.id), op];
}

export function putLocal(state: MarkersState, m: Omit<Marker, 'updatedAt'>, now = new Date()): MarkersState {
  const marker: Marker = { ...m, legend: m.legend.trim().slice(0, 120) || 'Repère', updatedAt: now.toISOString() };
  return {
    markers: { ...state.markers, [marker.id]: marker },
    outbox: enqueue(state.outbox, { type: 'put', id: marker.id, at: marker.updatedAt }),
  };
}

export function deleteLocal(state: MarkersState, id: string, now = new Date()): MarkersState {
  const { [id]: _removed, ...rest } = state.markers;
  return { markers: rest, outbox: enqueue(state.outbox, { type: 'delete', id, at: now.toISOString() }) };
}

/** Retire de la file une opération confirmée par le serveur (si elle n'a pas été remplacée entre-temps). */
export function ack(state: MarkersState, op: OutboxOp): MarkersState {
  return { ...state, outbox: state.outbox.filter((o) => !(o.id === op.id && o.at === op.at)) };
}

/** Le serveur renvoie `null` pour les champs absents. */
export interface ServerMarker extends Omit<Marker, 'altitude' | 'description'> {
  altitude?: number | null;
  description?: string | null;
  deletedAt: string | null;
}

export function fromServer({ id, legend, kind, latitude, longitude, altitude, description, updatedAt }: ServerMarker): Marker {
  return {
    id, legend, kind, latitude, longitude, updatedAt,
    ...(altitude == null ? {} : { altitude }),
    ...(description == null ? {} : { description }),
  };
}

/**
 * Fusionne les changements serveur. Un repère avec une opération locale en attente
 * n'est pas écrasé (la file la renverra ; le serveur arbitrera par date).
 */
export function mergeServer(state: MarkersState, items: ServerMarker[]): MarkersState {
  const pending = new Set(state.outbox.map((o) => o.id));
  const markers = { ...state.markers };
  for (const it of items) {
    if (pending.has(it.id)) continue;
    if (it.deletedAt) delete markers[it.id];
    else markers[it.id] = fromServer(it);
  }
  return { ...state, markers };
}

/** Liste triée du plus récent au plus ancien. */
export const markerList = (s: MarkersState): Marker[] =>
  Object.values(s.markers).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
