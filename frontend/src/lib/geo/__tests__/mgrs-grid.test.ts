import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { tracksToLines } from '../lines';
import { distanceMeters } from '../measure';
import { gridStep, mgrsGrid, snapBounds } from '../mgrs-grid';
import { thin, trackStats, trackView } from '../profile';
import type { Track } from '../transfer-types';
import { toUtm } from '../utm';

const COLMAR = { west: 7.30, south: 48.05, east: 7.40, north: 48.10 };

describe('grille MGRS', () => {
  it('pas adaptatif selon le zoom', () => {
    assert.deepEqual([5, 6, 9, 12, 15, 19].map(gridStep), [null, 100_000, 10_000, 1_000, 100, 100]);
    assert.equal(mgrsGrid(COLMAR, 5).features.length, 0);
  });

  it('les lignes kilométriques tombent sur des multiples de 1 000 m (écart < 1 m)', () => {
    const grid = mgrsGrid(COLMAR, 13);
    assert.ok(grid.features.length > 8);
    for (const f of grid.features) {
      const value = Number(f.properties.value);
      assert.equal(value % 1000, 0);
      for (const [longitude, latitude] of f.geometry.coordinates) {
        const u = toUtm({ latitude, longitude }, 32);
        // Chaque sommet est sur une ligne d'easting ou de northing constant
        const gap = Math.min(Math.abs(u.easting - value), Math.abs(u.northing - value));
        const atEdge = longitude === 6 || longitude === 12;
        assert.ok(atEdge || gap < 1, `écart ${gap} m`);
      }
    }
    assert.ok(grid.features.some((f) => f.properties.kind === 'major'));
  });

  it('coupe chaque fuseau à son méridien et trace la limite', () => {
    const b = { west: 5.9, south: 45.4, east: 6.1, north: 45.5 };
    const grid = mgrsGrid(b, 13);
    const zone = grid.features.filter((f) => f.properties.kind === 'zone');
    assert.deepEqual(zone.map((f) => f.geometry.coordinates[0][0]), [6]);
    for (const f of grid.features.filter((x) => x.properties.kind !== 'zone')) {
      const lons = f.geometry.coordinates.map((c) => c[0]);
      assert.ok(Math.max(...lons) <= 6 + 1e-9 || Math.min(...lons) >= 6 - 1e-9, 'ligne à cheval sur deux fuseaux');
    }
  });

  it('reste bornée sur de grandes emprises, à l’équateur et aux pôles', () => {
    for (const [b, z] of [
      [{ west: -6, south: 41, east: 10, north: 52 }, 15], [{ west: 2, south: -1, east: 3, north: 1 }, 9],
      [{ west: -180, south: -90, east: 180, north: 90 }, 6],
    ] as const) {
      const { features } = mgrsGrid(b, z);
      assert.ok(features.length > 0 && features.length < 1200, String(features.length));
      assert.ok(features.every((f) => f.geometry.coordinates.every((c) => c.every(Number.isFinite))));
    }
  });

  it('se recalcule rarement : emprise alignée stable et englobante', () => {
    const a = snapBounds(COLMAR);
    assert.ok(a.west <= COLMAR.west && a.east >= COLMAR.east && a.south <= COLMAR.south && a.north >= COLMAR.north);
    assert.deepEqual(snapBounds({ ...COLMAR, west: 7.301, east: 7.401 }), a);
  });

  it('calcule en moins de 20 ms à l’échelle terrain', () => {
    const start = performance.now();
    for (let i = 0; i < 20; i += 1) mgrsGrid(COLMAR, 15);
    assert.ok((performance.now() - start) / 20 < 20);
  });
});

describe('traces', () => {
  const track: Track = {
    id: 't', name: 'T',
    segments: [
      [100, 101, 99, 150, 120].map((altitude, i) => ({ latitude: 48 + i * 0.001, longitude: 7, altitude })),
      [{ latitude: 49, longitude: 7 }, { latitude: 49.001, longitude: 7 }],
    ],
  };

  it('distance sans les coupures, dénivelés filtrés du bruit', () => {
    const s = trackStats(track);
    const step = distanceMeters({ latitude: 48, longitude: 7 }, { latitude: 48.001, longitude: 7 });
    assert.ok(Math.abs(s.distance - 5 * step) < 0.5);
    assert.deepEqual([s.gain, s.loss, s.min, s.max, s.samples.length], [50, 30, 99, 150, 5]);
    assert.equal(trackStats({ ...track, segments: [track.segments[1]] }).min, null);
  });

  it('simplifie, cadre et convertit en lignes', () => {
    assert.deepEqual(thin([1, 2, 3, 4, 5], 3), [1, 3, 5]);
    assert.deepEqual(thin([1, 2], 3), [1, 2]);
    const view = trackView(track);
    assert.ok(Math.abs(view.center.latitude - 48.5005) < 1e-9 && view.zoom >= 5 && view.zoom <= 16);
    assert.equal(tracksToLines([track]).features.length, 2);
  });
});
