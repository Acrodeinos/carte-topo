import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { distanceMeters } from '../measure';
import { parseCoordinate, parseMgrs, toMgrs } from '../mgrs';
import { POINTS } from './points';

describe('MGRS', () => {
  it('valeur de la maquette (Colmar)', () => {
    assert.equal(toMgrs({ latitude: 48.07734, longitude: 7.3582 }), '32U LU 77714 26200');
  });

  for (const p of POINTS) {
    // La troncature au mètre peut décaler d'au plus √2 m ; on lit à 1 m de précision.
    it(`${p.name} : aller-retour au mètre`, () => {
      const text = toMgrs(p);
      const back = parseMgrs(text);
      assert.ok(back, `illisible : ${text}`);
      assert.ok(distanceMeters(p, back) < 1.5, `${text} → ${distanceMeters(p, back)} m`);
    });
  }

  it('précision réduite : 2 chiffres = case de 1 km', () => {
    assert.equal(toMgrs({ latitude: 48.07734, longitude: 7.3582 }, 2), '32U LU 77 26');
    const sw = parseMgrs('32ULU7726');
    assert.ok(sw); assert.ok(distanceMeters(sw, { latitude: 48.07734, longitude: 7.3582 }) < 1500);
  });

  it('accepte minuscules et espaces, refuse les saisies invalides', () => {
    assert.ok(parseMgrs(' 32u lu 77714 26200 '));
    for (const bad of ['', '32U', '99U LU 77714 26200', '32U LU 777 26200', '32U LU 77714 2620', '32I LU 1 1', '32U ZZ 11 11', 'abc']) {
      assert.equal(parseMgrs(bad), null, bad);
    }
  });

  it('parseCoordinate : MGRS ou « lat, lon »', () => {
    assert.ok(parseCoordinate('32U LU 77714 26200'));
    assert.equal(parseCoordinate('32U LU 7771 26200'), null);
    assert.deepEqual(parseCoordinate('48.07734, 7.3582'), { latitude: 48.07734, longitude: 7.3582 });
    assert.deepEqual(parseCoordinate('-33.5 ; 151'), { latitude: -33.5, longitude: 151 });
    for (const bad of [',', '48.07,', ' , 7.3', '95, 7', '48, 190', '48', 'x, y']) {
      assert.equal(parseCoordinate(bad), null, JSON.stringify(bad));
    }
  });
});
