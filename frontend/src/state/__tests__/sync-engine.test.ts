import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { deleteLocal, markerList, putLocal } from '../markers-store';
import { resolveConflict, restoreState, retryErrors, syncStateOf } from '../outbox';
import { fakeServer, harness, marker, tick } from './fake-server';

describe('synchronisation hors ligne', () => {
  it('mode avion : créer, éditer, supprimer puis retour réseau, sans doublon ni perte', async () => {
    const server = fakeServer();
    const device = harness(server);
    device.act((s) => putLocal(s, marker('old', 'Ancien'), tick()));
    await device.sync();

    server.offline = true;
    device.act((s) => putLocal(s, marker('a', 'Créé hors ligne'), tick()));
    device.act((s) => putLocal(s, marker('a', 'Puis modifié'), tick()));
    device.act((s) => putLocal(s, marker('b', 'Éphémère'), tick()));
    device.act((s) => deleteLocal(s, 'b', tick()));
    device.act((s) => deleteLocal(s, 'old', tick()));
    await assert.rejects(device.sync());
    assert.equal(device.state.outbox.length, 3);
    assert.equal(syncStateOf(device.state, 'a'), 'pending');

    server.offline = false;
    await device.sync();
    await device.sync();
    assert.deepEqual(device.state.outbox, []);
    assert.deepEqual(server.alive(), ['a:Puis modifié']);
    assert.deepEqual(markerList(device.state).map((m) => m.legend), ['Puis modifié']);

    const other = harness(server);
    await other.sync();
    assert.deepEqual(markerList(other.state).map((m) => m.legend), ['Puis modifié']);
  });

  it('accusé de réception perdu puis nouvelle édition : pas de faux conflit', async () => {
    const server = fakeServer();
    const device = harness(server);
    device.act((s) => putLocal(s, marker('a', 'v1'), tick()));
    server.loseAnswer = true;
    await assert.rejects(device.sync());
    device.act((s) => putLocal(s, marker('a', 'v2'), tick()));
    await device.sync();
    assert.deepEqual([server.alive(), device.state.outbox], [['a:v2'], []]);
  });

  it('édition pendant l’envoi : la seconde version part ensuite', async () => {
    const server = fakeServer();
    const device = harness(server);
    device.act((s) => putLocal(s, marker('a', 'v1'), tick()));
    server.onWrite = () => { server.onWrite = undefined; device.act((s) => putLocal(s, marker('a', 'v2'), tick())); };
    await device.sync();
    assert.equal(device.state.outbox.length, 1);
    await device.sync();
    assert.deepEqual([server.alive(), device.state.outbox], [['a:v2'], []]);
  });

  async function diverge() {
    const server = fakeServer();
    const one = harness(server), two = harness(server);
    one.act((s) => putLocal(s, marker('a', 'origine'), tick()));
    await one.sync();
    await two.sync();
    two.act((s) => putLocal(s, marker('a', 'de l’autre'), tick()));
    await two.sync();
    one.act((s) => putLocal(s, marker('a', 'la mienne'), tick()));
    await one.sync();
    return { server, one };
  }

  it('conflit signalé sans écrasement, puis « garder la mienne »', async () => {
    const { server, one } = await diverge();
    assert.equal(syncStateOf(one.state, 'a'), 'conflict');
    assert.equal(one.state.markers.a.legend, 'la mienne');
    assert.deepEqual(server.alive(), ['a:de l’autre']);
    one.act((s) => resolveConflict(s, 'a', 'local', tick()));
    await one.sync();
    assert.deepEqual([server.alive(), one.state.outbox], [['a:la mienne'], []]);
  });

  it('conflit résolu par « prendre le serveur »', async () => {
    const { one } = await diverge();
    one.act((s) => resolveConflict(s, 'a', 'server'));
    assert.equal(one.state.markers.a.legend, 'de l’autre');
    assert.equal(syncStateOf(one.state, 'a'), 'synced');
  });

  it('refus définitif isolé, les autres envois continuent ; reprise manuelle', async () => {
    const server = fakeServer();
    const device = harness(server);
    server.reject = 'bad';
    device.act((s) => putLocal(s, marker('bad', 'x'), tick()));
    device.act((s) => putLocal(s, marker('ok', 'y'), tick()));
    await device.sync();
    assert.equal(syncStateOf(device.state, 'bad'), 'error');
    assert.deepEqual(server.alive(), ['ok:y']);
    server.reject = undefined;
    device.act(retryErrors);
    await device.sync();
    assert.equal(device.state.outbox.length, 0);
  });

  it('rattrape tout un historique paginé', async () => {
    const server = fakeServer(2);
    const writer = harness(server);
    for (const id of ['a', 'b', 'c', 'd', 'e']) writer.act((s) => putLocal(s, marker(id, id), tick()));
    await writer.sync();
    const reader = harness(server);
    await reader.sync();
    assert.equal(markerList(reader.state).length, 5);
  });

  it('relit un état enregistré sans écraser une saisie faite pendant le chargement', () => {
    const empty = { markers: {}, outbox: [] };
    const saved = putLocal(putLocal(empty, marker('a', 'enregistré'), tick()), marker('b', 'b'), tick());
    const typed = putLocal(empty, marker('a', 'saisi'), tick());
    const restored = restoreState(saved, typed);
    assert.equal(restored.markers.a.legend, 'saisi');
    assert.equal(restored.outbox.length, 2);
    assert.deepEqual(restoreState(null, empty), empty);
  });
});
