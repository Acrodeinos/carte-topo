import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fromUtm, latBand, toUtm, utmZone } from '../utm';
import { distanceMeters } from '../measure';
import { krugerUtm } from './kruger';
import { POINTS } from './points';

describe('UTM', () => {
  for (const p of POINTS) {
    it(`${p.name} : zone, bande et écart < 1 m avec la référence de Krüger`, () => {
      const u = toUtm(p);
      assert.equal(u.zone, p.zone);
      assert.equal(u.band, p.band);
      const ref = krugerUtm(p, p.zone);
      assert.ok(Math.abs(u.easting - ref.easting) < 1, `easting ${u.easting} ≠ ${ref.easting}`);
      assert.ok(Math.abs(u.northing - ref.northing) < 1, `northing ${u.northing} ≠ ${ref.northing}`);
    });

    it(`${p.name} : aller-retour < 1 m`, () => {
      const u = toUtm(p);
      const back = fromUtm(u.zone, p.latitude >= 0, u.easting, u.northing);
      assert.ok(distanceMeters(p, back) < 1);
    });
  }

  it('valeurs de la maquette (Colmar)', () => {
    const u = toUtm({ latitude: 48.07734, longitude: 7.3582 });
    assert.equal(Math.round(u.easting), 377714);
    assert.equal(Math.round(u.northing), 5326200);
  });

  it('méridien central sur l’équateur : (500 000, 0)', () => {
    const u = toUtm({ latitude: 0, longitude: 3 });
    assert.ok(Math.abs(u.easting - 500_000) < 1e-6);
    assert.ok(Math.abs(u.northing) < 1e-6);
  });

  it('bornes : zones 1 et 60, bandes C et X, exceptions du Svalbard', () => {
    assert.equal(utmZone({ latitude: 0, longitude: -180 }), 1);
    assert.equal(utmZone({ latitude: 0, longitude: 180 }), 60);
    assert.equal(latBand(-80), 'C');
    assert.equal(latBand(84), 'X');
    assert.equal(latBand(-89), 'C');
    for (const [lon, zone] of [[5, 31], [10, 33], [25, 35], [38, 37]]) {
      assert.equal(utmZone({ latitude: 78, longitude: lon }), zone, `Svalbard ${lon}°`);
    }
  });

  it('force une zone voisine (grille à cheval sur deux fuseaux)', () => {
    const p = { latitude: 45.5, longitude: 6.2 };
    const u = toUtm(p, 31);
    assert.equal(u.zone, 31);
    assert.ok(distanceMeters(p, fromUtm(31, true, u.easting, u.northing)) < 1);
  });
});
