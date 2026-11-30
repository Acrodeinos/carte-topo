/** Serveur et appareil factices reproduisant le contrat de `/api/markers`. */
import type { Marker, MarkersState, ServerMarker } from '../markers-store';
import { runSync, type MarkersApi } from '../sync-engine';

let clock = Date.UTC(2026, 10, 30);
export const tick = () => new Date((clock += 1000));
export const marker = (id: string, legend: string): Omit<Marker, 'updatedAt'> =>
  ({ id, legend, kind: 'point', latitude: 48, longitude: 7 });

const fail = (status: number, item?: ServerMarker) =>
  Object.assign(new Error(`HTTP ${status}`), { status, details: { item } });

export function fakeServer(pageSize = 100) {
  const rows = new Map<string, ServerMarker & { seq: number }>();
  let seq = 0;
  const store = (m: ServerMarker) => { const row = { ...m, seq: (seq += 1) }; rows.set(m.id, row); return row; };
  const server = {
    offline: false,
    loseAnswer: false,
    reject: undefined as string | undefined,
    onWrite: undefined as (() => void) | undefined,
    alive: () => [...rows.values()].filter((r) => !r.deletedAt).map((r) => `${r.id}:${r.legend}`).sort(),
    api: null as unknown as MarkersApi,
  };
  const guard = () => { if (server.offline) throw fail(0); };
  const answer = <T>(value: T) => {
    server.onWrite?.();
    if (server.loseAnswer) { server.loseAnswer = false; throw fail(0); }
    return value;
  };
  server.api = {
    async put(m, known) {
      guard();
      if (m.id === server.reject) throw fail(400);
      const current = rows.get(m.id);
      if (current && !current.deletedAt && current.legend === m.legend) return answer(current);
      if (current && !known?.includes(current.updatedAt)) throw fail(409, current);
      return answer(store({ ...m, deletedAt: null }));
    },
    async remove(id, at, known) {
      guard();
      const current = rows.get(id);
      if (!current || current.deletedAt) return answer(current ?? null);
      if (!known?.includes(current.updatedAt)) throw fail(409, current);
      return answer(store({ ...current, updatedAt: at, deletedAt: at }));
    },
    async fetch({ since, after }) {
      guard();
      // Le curseur factice est le numéro d'écriture
      const from = Number(after ?? since ?? 0);
      const all = [...rows.values()].filter((r) => r.seq > from).sort((a, b) => a.seq - b.seq);
      const items = all.slice(0, pageSize);
      const last = String(items.at(-1)?.seq ?? from);
      return { items, serverTime: String(seq), next: all.length > pageSize ? { since: last, after: last } : undefined };
    },
  };
  return server;
}

export function harness(server: ReturnType<typeof fakeServer>) {
  let cursor: string | null = null;
  const device = {
    state: { markers: {}, outbox: [] } as MarkersState,
    act(change: (s: MarkersState) => MarkersState) { device.state = change(device.state); },
    sync: () => runSync({
      get: () => device.state,
      commit: (next) => { device.state = next; },
      api: server.api,
      readCursor: async () => cursor,
      writeCursor: async (value) => { cursor = value; },
    }),
  };
  return device;
}
