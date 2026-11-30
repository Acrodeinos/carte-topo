import { requestJson } from './api';
import type { Marker, ServerMarker } from '@/state/markers-store';

/** Client HTTP des repères (backend Hono : /api/markers). */

export function fetchMarkersSince(since: string | null, signal?: AbortSignal) {
  const q = new URLSearchParams({ limit: '1000' });
  if (since) q.set('since', since);
  return requestJson<{ items: ServerMarker[]; serverTime: string }>(`/api/markers?${q.toString()}`, { signal });
}

export function putMarker(m: Marker, signal?: AbortSignal) {
  const body = { legend: m.legend, kind: m.kind, latitude: m.latitude, longitude: m.longitude, updatedAt: m.updatedAt };
  return requestJson<{ item: ServerMarker }>(`/api/markers/${encodeURIComponent(m.id)}`, {
    method: 'PUT',
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function removeMarker(id: string, at: string, signal?: AbortSignal) {
  return requestJson<{ id: string; deleted: boolean }>(
    `/api/markers/${encodeURIComponent(id)}?at=${encodeURIComponent(at)}`,
    { method: 'DELETE', signal }
  );
}
