import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatBearing, formatCoord, formatDistance, formatScale, scaleDenominator } from '../format';
import { bearingDeg, bearingFor, distanceMeters, gridConvergence, toLambert93, toMils } from '../measure';

const colmar = { latitude: 48.07734, longitude: 7.3582 };
const close = (a: number, b: number, tolerance: number) => assert.ok(Math.abs(a - b) <= tolerance, `${a} ≉ ${b}`);

describe('mesures', () => {
  it('distance nulle et degré de latitude', () => {
    assert.equal(distanceMeters(colmar, colmar), 0);
    close(distanceMeters({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 }), 111_195, 5);
  });

  it('azimuts cardinaux, toujours dans [0, 360[', () => {
    const o = { latitude: 0, longitude: 0 };
    assert.equal(bearingDeg(o, { latitude: 1, longitude: 0 }), 0);
    close(bearingDeg(o, { latitude: 0, longitude: 1 }), 90, 1e-9);
    close(bearingDeg(o, { latitude: -1, longitude: 0 }), 180, 1e-9);
    close(bearingDeg(o, { latitude: 0, longitude: -1 }), 270, 1e-9);
  });

  it('millièmes OTAN : 6400 par tour, 360° revient à 0', () => {
    assert.equal(toMils(0), 0);
    assert.equal(toMils(360), 0);
    assert.equal(toMils(90), 1600);
    assert.equal(toMils(359.99), 0);
  });

  it('Lambert 93 au centimètre (valeur du géocodeur IGN)', () => {
    const l = toLambert93({ latitude: 48.077417, longitude: 7.358411 });
    close(l.x, 1_024_408.87, 0.05);
    close(l.y, 6_784_181.95, 0.05);
  });

  it('convergence et nord de référence', () => {
    assert.equal(gridConvergence({ latitude: 45, longitude: 9 }), 0);
    const g = gridConvergence(colmar);
    assert.ok(g < 0, 'à l’ouest du méridien central, convergence négative');
    assert.equal(bearingFor(10, colmar, 'true', 2), 10);
    assert.equal(bearingFor(1, colmar, 'magnetic', 2), 359);
    close(bearingFor(10, colmar, 'grid', 2), 10 - g, 1e-9);
  });
});

describe('formats', () => {
  it('coordonnées dans les 4 formats', () => {
    assert.equal(formatCoord(colmar, 'MGRS'), '32U LU 77714 26200');
    assert.equal(formatCoord(colmar, 'UTM'), '32U 377714 E 5326200 N');
    assert.equal(formatCoord(colmar, 'WGS84'), '48.07734° N · 7.35820° E');
    assert.equal(formatCoord({ latitude: -1, longitude: -2 }, 'WGS84'), '1.00000° S · 2.00000° O');
    assert.match(formatCoord(colmar, 'L93'), /^X 1\s024\s\d{3} · Y 6\s784\s\d{3}$/);
  });

  it('distances, azimuts et échelle', () => {
    assert.equal(formatDistance(999), '999 m');
    assert.equal(formatDistance(1500), '1,50 km');
    assert.equal(formatDistance(12_340), '12,3 km');
    assert.equal(formatBearing(325, 'both', 'magnetic'), '325° · 5778 mil M');
    assert.equal(formatBearing(360, 'deg', 'true'), '0° V');
    assert.equal(formatBearing(90, 'mil', 'grid'), '1600 mil G');
    assert.equal(scaleDenominator(3.9), 25_000);
    assert.match(formatScale(25_000), /^1:25\s000$/);
  });
});
