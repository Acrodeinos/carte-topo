/** Types des repères et de la file d'opérations (sans dépendance). */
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
