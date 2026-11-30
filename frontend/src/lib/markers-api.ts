import { requestJson } from './api';
import type { ServerMarker } from '@/state/markers-store';
import type { MarkersApi, Page } from '@/state/sync-engine';

/** Client HTTP des repères (backend Hono : /api/markers). */
const path = (id: string) => `/api/markers/${encodeURIComponent(id)}`;

export const markersApi: MarkersApi = {
  async put({ id, ...marker }, known) {
    const res = await requestJson<{ item: ServerMarker }>(path(id), {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...marker, known }),
    });
    return res.item;
  },
  async remove(id, at, known) {
    const q = new URLSearchParams({ at });
    if (known) q.set('known', known.join(','));
    const res = await requestJson<{ item: ServerMarker | null }>(`${path(id)}?${q.toString()}`, { method: 'DELETE' });
    return res.item;
  },
  fetch({ since, after }) {
    const q = new URLSearchParams({ limit: '1000' });
    if (since) q.set('since', since);
    if (after) q.set('after', after);
    return requestJson<Page>(`/api/markers?${q.toString()}`);
  },
};
