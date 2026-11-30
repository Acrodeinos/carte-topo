import { mergeServer, type Marker, type MarkersState, type ServerMarker } from './markers-store';
import { confirm, knownVersions, markConflict, markError, markSent } from './outbox';

/** Moteur de synchronisation (sans React ni réseau réel : tout est injecté). */
export interface Cursor { since: string | null; after?: string }
export interface Page { items: ServerMarker[]; serverTime: string; next?: { since: string; after: string } }
export interface MarkersApi {
  put(marker: Marker, known: string[] | undefined): Promise<ServerMarker>;
  remove(id: string, at: string, known: string[] | undefined): Promise<ServerMarker | null>;
  fetch(cursor: Cursor): Promise<Page>;
}
export interface SyncDeps {
  get: () => MarkersState;
  commit: (next: MarkersState) => void;
  api: MarkersApi;
  readCursor: () => Promise<string | null>;
  writeCursor: (since: string) => Promise<void>;
}

// Boucles bornées
export const MAX_OPS_PER_SYNC = 50;
export const MAX_PAGES_PER_SYNC = 20;
/** Refus définitifs (donnée invalide) ; toute autre erreur sera réessayée. */
const REJECTED = [400, 413, 422];

interface ApiFailure { status?: number; message?: string; details?: { item?: ServerMarker | null } }

async function push({ get, commit, api }: SyncDeps) {
  for (const queued of get().outbox.filter((o) => !o.status).slice(0, MAX_OPS_PER_SYNC)) {
    const state = get();
    const op = state.outbox.find((o) => o.id === queued.id && !o.status);
    if (!op) continue;
    const marker = state.markers[op.id];
    const known = knownVersions(op);
    // Trace de l'envoi enregistrée AVANT la requête : un accusé perdu ne créera pas de faux conflit
    commit(markSent(state, op));
    try {
      let item: ServerMarker | null = null;
      if (op.type === 'delete') item = await api.remove(op.id, op.at, known);
      else if (marker) item = await api.put(marker, known);
      commit(confirm(get(), op, item));
    } catch (error) {
      const { status = 0, message = 'Envoi refusé.', details } = error as ApiFailure;
      if (status === 409) commit(markConflict(get(), op.id, details?.item ?? null));
      else if (REJECTED.includes(status)) commit(markError(get(), op, message));
      else throw error; // réseau ou serveur indisponible : la file est conservée
    }
  }
}

async function pull({ get, commit, api, readCursor, writeCursor }: SyncDeps) {
  let cursor: Cursor = { since: await readCursor() };
  let startedAt: string | null = null;
  for (let page = 0; page < MAX_PAGES_PER_SYNC; page += 1) {
    const res = await api.fetch(cursor);
    startedAt ??= res.serverTime;
    commit(mergeServer(get(), res.items));
    if (!res.next) return writeCursor(startedAt);
    cursor = res.next;
  }
  // Très gros rattrapage : on reprendra ici (1 ms de recouvrement pour les écritures simultanées)
  if (cursor.since) await writeCursor(new Date(Date.parse(cursor.since) - 1).toISOString());
}

/** Envoie la file puis récupère les changements. Lève si le serveur est injoignable. */
export async function runSync(deps: SyncDeps): Promise<void> {
  await push(deps);
  await pull(deps);
}
