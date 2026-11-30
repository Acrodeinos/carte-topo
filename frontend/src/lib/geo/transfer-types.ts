import { KINDS, type MarkerKind } from '../../state/markers-store';

/** Modèle d'échange commun à GPX, KML et GeoJSON, avec la validation des entrées. */
export interface TransferPoint {
  id?: string;
  legend: string;
  kind: MarkerKind;
  latitude: number;
  longitude: number;
  altitude?: number;
  description?: string;
  /** ISO 8601 */
  time?: string;
}
export interface TrackPoint { latitude: number; longitude: number; altitude?: number; time?: string }
export interface Track { id: string; name: string; segments: TrackPoint[][] }
export interface TransferData { markers: TransferPoint[]; tracks: Track[] }
export interface ImportResult extends TransferData { skipped: number }

export const MAX_FILE_CHARS = 10_000_000;
export const MAX_MARKERS = 5_000;
export const MAX_TRACK_POINTS = 100_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const toNumber = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN);

export function toPosition(lat: unknown, lon: unknown): { latitude: number; longitude: number } | null {
  const latitude = toNumber(lat), longitude = toNumber(lon);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
}
export function toAltitude(v: unknown): number | undefined {
  const n = toNumber(v);
  return n >= -12_000 && n <= 100_000 ? n : undefined;
}
export const toText = (v: unknown, max: number): string | undefined =>
  typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
export function toTime(v: unknown): string | undefined {
  const t = typeof v === 'string' ? Date.parse(v.trim()) : NaN;
  return Number.isNaN(t) ? undefined : new Date(t).toISOString();
}
export const toId = (v: unknown): string | undefined =>
  typeof v === 'string' && UUID.test(v.trim()) ? v.trim().toLowerCase() : undefined;
export const toKind = (v: unknown): MarkerKind => KINDS.find((k) => k === String(v).trim().toLowerCase()) ?? 'point';

/** Objet sans clés `undefined` (comparaisons et sérialisation stables). */
export const compact = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

/** Point normalisé, ou null si la position est invalide. */
export function toPoint(raw: Record<string, unknown>, lat: unknown, lon: unknown): TransferPoint | null {
  const at = toPosition(lat, lon);
  if (!at) return null;
  return compact({
    id: toId(raw.id), legend: toText(raw.legend, 120) ?? 'Repère', kind: toKind(raw.kind), ...at,
    altitude: toAltitude(raw.altitude), description: toText(raw.description, 2000), time: toTime(raw.time),
  });
}
