import type { TransferPoint } from '../lib/geo/transfer-types';
import { newId, putLocal, type Marker, type MarkersState } from './markers-store';

/**
 * Applique des points importés sans jamais écraser plus récent : un repère identique ou
 * modifié depuis la date du fichier est conservé tel quel.
 */
export function applyImport(state: MarkersState, points: TransferPoint[], now = new Date()) {
  let next = state;
  let added = 0, updated = 0, kept = 0;
  const key = (m: { legend: string; latitude: number; longitude: number }) => `${m.latitude};${m.longitude};${m.legend}`;
  const known = new Set(Object.values(state.markers).map(key));
  for (const { time, id, ...point } of points) {
    const existing = id ? next.markers[id] : undefined;
    const same = existing
      ? key(existing) === key(point) && existing.kind === point.kind
        && existing.altitude === point.altitude && existing.description === point.description
      : known.has(key(point));
    if (same || (existing && time && existing.updatedAt > time)) { kept += 1; continue; }
    const marker: Omit<Marker, 'updatedAt'> = { ...point, id: id ?? newId() };
    next = putLocal(next, marker, now);
    known.add(key(marker));
    if (existing) updated += 1;
    else added += 1;
  }
  return { state: next, added, updated, kept };
}
