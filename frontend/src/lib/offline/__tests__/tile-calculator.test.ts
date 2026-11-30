import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { boundsSizeKm, countTiles, estimateBytes, formatBytes, latToY, lonToX, tileRange, tiles, type LayerZooms } from '../tile-calculator';

const WORLD = { west: -180, south: -85.06, east: 180, north: 85.06 };
const COLMAR = { west: 7.3, south: 48.05, east: 7.4, north: 48.1 };
const PLAN: LayerZooms = { id: 'plan', minZoom: 0, maxZoom: 19 };
const CADASTRE: LayerZooms = { id: 'cadastre', minZoom: 13, maxZoom: 19 };

describe('calcul des tuiles', () => {
  it('tuile de référence (formule slippy map)', () => {
    assert.deepEqual([lonToX(7.3582, 15), latToY(48.07734, 15)], [17053, 11380]);
    assert.deepEqual([lonToX(0, 1), latToY(0, 1)], [1, 1]);
  });

  it('monde entier : 4^z tuiles par niveau', () => {
    assert.equal(countTiles(WORLD, 0, 0, [PLAN]), 1);
    assert.equal(countTiles(WORLD, 0, 3, [PLAN]), 1 + 4 + 16 + 64);
  });

  it('bornes extrêmes ramenées dans la grille', () => {
    assert.deepEqual(tileRange({ west: -200, south: -90, east: 200, north: 90 }, 2), { x0: 0, x1: 3, y0: 0, y1: 3 });
  });

  it('respecte les échelles propres à chaque couche', () => {
    assert.equal(countTiles(COLMAR, 8, 12, [CADASTRE]), 0);
    assert.equal(countTiles(COLMAR, 8, 14, [PLAN, CADASTRE]), countTiles(COLMAR, 8, 14, [PLAN]) + countTiles(COLMAR, 13, 14, [PLAN]));
  });

  it('énumère exactement le nombre annoncé, sans doublon, des niveaux larges aux fins', () => {
    const all = [...tiles(COLMAR, 9, 15, [PLAN, CADASTRE])];
    assert.equal(all.length, countTiles(COLMAR, 9, 15, [PLAN, CADASTRE]));
    assert.equal(new Set(all.map((t) => `${t.layer}/${t.z}/${t.x}/${t.y}`)).size, all.length);
    assert.deepEqual(all.map((t) => t.z), all.map((t) => t.z).sort((a, b) => a - b));
    assert.equal(countTiles(COLMAR, 15, 9, [PLAN]), 0);
  });

  it('estime le poids et la taille de la zone', () => {
    assert.equal(estimateBytes(WORLD, 0, 1, [PLAN]), 5 * 60_000);
    const size = boundsSizeKm(COLMAR);
    assert.ok(Math.abs(size.width - 7.4) < 0.1 && Math.abs(size.height - 5.6) < 0.1);
    assert.equal(formatBytes(1500), '2 Ko');
    assert.equal(formatBytes(2_500_000), '2,5 Mo');
    assert.equal(formatBytes(42_000_000), '42 Mo');
  });
});
