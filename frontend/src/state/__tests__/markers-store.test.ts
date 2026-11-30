import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { deleteLocal, markerList, mergeServer, newId, putLocal, type MarkersState } from '../markers-store';
import { confirm, knownVersions } from '../outbox';

const EMPTY: MarkersState = { markers: {}, outbox: [] };
const at = (s: number) => new Date(Date.UTC(2026, 10, 30, 10, 0, s));
const base = { id: 'a', legend: 'Gué', kind: 'point' as const, latitude: 48, longitude: 7 };

describe('markers-store', () => {
  it('ajout : visible immédiatement et mis en file', () => {
    const s = putLocal(EMPTY, base, at(1));
    assert.equal(s.markers.a.legend, 'Gué');
    assert.deepEqual(s.outbox.map((o) => [o.type, o.id]), [['put', 'a']]);
  });

  it('modification : une seule opération en attente, la plus récente', () => {
    const s = putLocal(putLocal(EMPTY, base, at(1)), { ...base, legend: 'Gué nord' }, at(2));
    assert.equal(s.outbox.length, 1);
    assert.equal(s.outbox[0].at, at(2).toISOString());
    assert.equal(s.markers.a.legend, 'Gué nord');
  });

  it('légende vide ou trop longue normalisée', () => {
    assert.equal(putLocal(EMPTY, { ...base, legend: '   ' }).markers.a.legend, 'Repère');
    assert.equal(putLocal(EMPTY, { ...base, legend: 'x'.repeat(300) }).markers.a.legend.length, 120);
  });

  it('suppression : retire le repère et remplace l’opération en attente', () => {
    const s = deleteLocal(putLocal(EMPTY, base, at(1)), 'a', at(2));
    assert.deepEqual(s.markers, {});
    assert.deepEqual(s.outbox.map((o) => o.type), ['delete']);
  });

  it('un accusé pour une opération remplacée la garde et la recale sur la version serveur', () => {
    const first = putLocal(EMPTY, base, at(1));
    const second = putLocal(first, base, at(2));
    const server = { ...first.markers.a, deletedAt: null };
    const kept = confirm(second, first.outbox[0], server);
    assert.deepEqual(knownVersions(kept.outbox[0]), [server.updatedAt]);
    assert.equal(confirm(second, second.outbox[0], server).outbox.length, 0);
  });

  it('une modification retient la version serveur d’origine', () => {
    const server = { ...base, updatedAt: at(1).toISOString(), deletedAt: null };
    const edited = putLocal(putLocal(mergeServer(EMPTY, [server]), base, at(2)), base, at(3));
    assert.deepEqual(knownVersions(edited.outbox[0]), [server.updatedAt]);
    assert.deepEqual(knownVersions(putLocal(EMPTY, base).outbox[0]), []);
    assert.equal(knownVersions({ type: 'put', id: 'a', at: 'x' }), undefined);
  });

  it('fusion serveur : applique, supprime, et protège les modifications locales', () => {
    const local = putLocal(EMPTY, base, at(5));
    const server = { ...base, legend: 'serveur', updatedAt: at(9).toISOString(), deletedAt: null };
    assert.equal(mergeServer(local, [server]).markers.a.legend, 'Gué');
    const synced = { ...local, outbox: [] };
    assert.equal(mergeServer(synced, [server]).markers.a.legend, 'serveur');
    assert.deepEqual(mergeServer(synced, [{ ...server, deletedAt: at(9).toISOString() }]).markers, {});
  });

  it('liste triée du plus récent au plus ancien, identifiants UUID v4 uniques', () => {
    const s = putLocal(putLocal(EMPTY, base, at(1)), { ...base, id: 'b' }, at(2));
    assert.deepEqual(markerList(s).map((m) => m.id), ['b', 'a']);
    const ids = new Set(Array.from({ length: 200 }, newId));
    assert.equal(ids.size, 200);
    for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
