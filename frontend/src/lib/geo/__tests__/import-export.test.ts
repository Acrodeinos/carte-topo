import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { applyImport } from '../../../state/import-plan';
import { putLocal, type MarkersState } from '../../../state/markers-store';
import { EXCHANGE_FORMATS, exportData } from '../export';
import { ImportError, importData } from '../import';
import type { TransferData } from '../transfer-types';
import { escapeXml, parseXml } from '../xml';

const ID = '2b1f6f0e-7c1a-4d0e-9a51-8f7f4c2a1d33';
const DATA: TransferData = {
  markers: [
    { id: ID, legend: `Gué <nord> & "sud" l'été`, kind: 'rdv', latitude: 48.077340123456, longitude: 7.358201987654, altitude: 187.25, description: 'Ligne 1\nLigne 2 ]]> é 🧭', time: '2026-11-30T10:11:12.345Z' },
    { id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', legend: 'Sud', kind: 'danger', latitude: -33.8568, longitude: -0.000001, time: '2026-01-02T00:00:00.000Z' },
    { id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeef', legend: 'Sans heure', kind: 'obs', latitude: 0, longitude: 180, altitude: 0 },
  ],
  tracks: [{
    id: 'aaaaaaaa-bbbb-4ccc-8ddd-ffffffffffff', name: 'Boucle & retour',
    segments: [
      [{ latitude: 48, longitude: 7, altitude: 200 }, { latitude: 48.001, longitude: 7.001, altitude: 210 }],
      [{ latitude: 48.002, longitude: 7.002 }, { latitude: 48.003, longitude: 7.003 }],
    ],
  }],
};

describe('aller-retour export puis import', () => {
  for (const format of EXCHANGE_FORMATS) {
    it(`${format} : 100 % des repères et traces, sans perte`, () => {
      const file = exportData(format, DATA, new Date('2026-11-30T00:00:00Z'));
      assert.equal(file.name, `carte-topo-2026-11-30.${format}`);
      const back = importData(file.content);
      assert.equal(back.skipped, 0);
      assert.deepEqual(back.markers, DATA.markers);
      assert.deepEqual(back.tracks, DATA.tracks);
    });
  }

  it('GPX et GeoJSON conservent l’horodatage des points de trace', () => {
    const segment = [
      { latitude: 1, longitude: 2, time: '2026-05-05T05:05:05.000Z' },
      { latitude: 1.1, longitude: 2.1, time: '2026-05-05T05:06:05.000Z' },
    ];
    const timed: TransferData = { markers: [], tracks: [{ ...DATA.tracks[0], segments: [segment] }] };
    for (const f of ['gpx', 'geojson'] as const) assert.deepEqual(importData(exportData(f, timed).content).tracks, timed.tracks);
  });
});

describe('import tolérant', () => {
  it('ignore et compte les coordonnées invalides', () => {
    const r = importData('<?xml version="1.0"?><gpx><wpt lat="95" lon="1"/><wpt lat="" lon="2"/><wpt lat="45" lon="2"><name>ok</name><type>inconnu</type><ele>abc</ele></wpt></gpx>');
    assert.equal(r.skipped, 2);
    assert.deepEqual(r.markers, [{ legend: 'ok', kind: 'point', latitude: 45, longitude: 2 }]);
  });

  it('lit un GPX tiers : préfixes, CDATA, commentaires, routes', () => {
    const r = importData('\uFEFF<!-- x --><g:gpx xmlns:g="u"><g:wpt lat="1" lon="2"><g:name><![CDATA[A & B]]></g:name><g:cmt>note &#233;</g:cmt></g:wpt><g:rte><g:name>R</g:name><g:rtept lat="1" lon="1"/><g:rtept lat="2" lon="2"/></g:rte></g:gpx>');
    assert.equal(r.markers[0].legend, 'A & B');
    assert.equal(r.markers[0].description, 'note é');
    assert.equal(r.tracks[0].name, 'R');
  });

  it('lit un GeoJSON minimal et un KML tiers', () => {
    const g = importData('{"type":"Feature","geometry":{"type":"MultiPoint","coordinates":[[7,48],[999,0]]},"properties":{"nom":"Source"}}');
    assert.equal(g.markers[0].legend, 'Source');
    assert.equal(g.skipped, 1);
    const k = importData('<kml><Folder><Placemark><name>K</name><Point><coordinates> 7.1,48.2,12 </coordinates></Point></Placemark></Folder></kml>');
    assert.deepEqual(k.markers, [{ legend: 'K', kind: 'point', latitude: 48.2, longitude: 7.1, altitude: 12 }]);
  });

  it('refuse les fichiers illisibles, trop gros ou inconnus', () => {
    for (const bad of ['', 'bonjour', '{oups', '<html></html>', 'x'.repeat(10_000_001)]) {
      assert.throws(() => importData(bad), ImportError);
    }
  });

  it('n’interprète aucune entité externe et retire les caractères interdits', () => {
    const tree = parseXml('<!DOCTYPE a [<!ENTITY x SYSTEM "file:///etc/passwd">]><a>&x;</a>');
    assert.ok(!JSON.stringify(tree).includes('root:'));
    assert.equal(escapeXml('a\u0000b\uD800c<'), 'abc&lt;');
  });
});

describe('application d’un import', () => {
  const empty: MarkersState = { markers: {}, outbox: [] };

  it('ajoute, puis ne duplique rien au second import', () => {
    const first = applyImport(empty, DATA.markers);
    assert.equal(first.added, 3);
    assert.equal(first.state.outbox.length, 3);
    const second = applyImport(first.state, DATA.markers);
    assert.deepEqual([second.added, second.updated, second.kept], [0, 0, 3]);
    const anonymous = applyImport(first.state, DATA.markers.map(({ id: _id, ...m }) => m));
    assert.equal(anonymous.added, 0);
  });

  it('n’écrase pas une version locale plus récente', () => {
    const local = putLocal(empty, { id: ID, legend: 'local', kind: 'point', latitude: 1, longitude: 1 }, new Date('2027-01-01'));
    const r = applyImport(local, [DATA.markers[0]]);
    assert.equal(r.kept, 1);
    assert.equal(r.state.markers[ID].legend, 'local');
  });
});
