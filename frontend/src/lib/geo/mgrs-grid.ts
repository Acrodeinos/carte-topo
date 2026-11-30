import { fromUtm, toUtm, type LatLng } from './utm';
import type { Bounds } from '../offline/tile-calculator';
import { line, type LineCollection, type LineFeature } from './lines';

/** Carroyage UTM / MGRS visible dans une emprise, au pas adapté au niveau de zoom. */
export const MIN_GRID_ZOOM = 6;
/** Plafond de lignes par fuseau : au-delà, on passe au pas supérieur. */
const MAX_LINES = 120;
const SAMPLES = 12;

/** Pas en mètres : 100 km, 10 km, 1 km puis 100 m ; null si la carte est trop dézoomée. */
export function gridStep(zoom: number): number | null {
  if (zoom < MIN_GRID_ZOOM) return null;
  return zoom < 9 ? 100_000 : zoom < 12 ? 10_000 : zoom < 15 ? 1_000 : 100;
}

/** Northing continu à travers l'équateur (négatif au sud). */
function project(p: LatLng, zone: number) {
  const u = toUtm(p, zone);
  return { e: u.easting, n: p.latitude < 0 ? u.northing - 10_000_000 : u.northing };
}

/** Découpe une polyligne aux méridiens limites du fuseau (interpolation aux bords). */
function clip(points: LatLng[], west: number, east: number): LatLng[] {
  const out: LatLng[] = [];
  points.forEach((p, i) => {
    const prev = points[i - 1];
    if (prev) {
      const crossings = [west, east]
        .map((lon) => ({ lon, t: (lon - prev.longitude) / (p.longitude - prev.longitude) }))
        .filter((c) => c.t > 0 && c.t < 1)
        .sort((a, b) => a.t - b.t);
      for (const c of crossings) out.push({ longitude: c.lon, latitude: prev.latitude + c.t * (p.latitude - prev.latitude) });
    }
    if (p.longitude >= west && p.longitude <= east) out.push(p);
  });
  return out;
}

const multiples = (min: number, max: number, step: number) =>
  Array.from({ length: Math.max(0, Math.floor(max / step) - Math.ceil(min / step) + 1) }, (_, i) => (Math.ceil(min / step) + i) * step);

function zoneLines(zone: number, b: Bounds, wanted: number): LineFeature[] {
  const west = Math.max(b.west, zone * 6 - 186), east = Math.min(b.east, zone * 6 - 180);
  if (east <= west) return [];
  const corners = [west, (west + east) / 2, east].flatMap((longitude) =>
    [b.south, (b.south + b.north) / 2, b.north].map((latitude) => project({ latitude, longitude }, zone)));
  const es = corners.map((c) => c.e), ns = corners.map((c) => c.n);
  const [e0, e1, n0, n1] = [Math.min(...es), Math.max(...es), Math.min(...ns), Math.max(...ns)];
  let step = wanted;
  while ((e1 - e0 + n1 - n0) / step > MAX_LINES) step *= 10;
  const along = (from: number, to: number, at: (v: number) => LatLng) =>
    clip(Array.from({ length: SAMPLES + 1 }, (_, i) => at(from + ((to - from) * i) / SAMPLES)), west, east);
  const feature = (value: number, points: LatLng[]) =>
    points.length > 1 ? [line(points, { kind: value % (step * 10) === 0 ? 'major' : 'minor', value, step })] : [];
  return [
    ...multiples(e0, e1, step).flatMap((e) => feature(e, along(n0, n1, (n) => fromUtm(zone, true, e, n)))),
    ...multiples(n0, n1, step).flatMap((n) => feature(n, along(e0, e1, (e) => fromUtm(zone, true, e, n)))),
  ];
}

export function mgrsGrid(bounds: Bounds, zoom: number): LineCollection {
  const step = gridStep(zoom);
  const b = {
    west: Math.max(bounds.west, -180), east: Math.min(bounds.east, 180),
    south: Math.max(bounds.south, -80), north: Math.min(bounds.north, 84),
  };
  if (step === null || b.east <= b.west || b.north <= b.south) return { type: 'FeatureCollection', features: [] };
  const first = Math.floor((b.west + 180) / 6) + 1;
  const last = Math.min(Math.ceil((b.east + 180) / 6), 60);
  const features: LineFeature[] = [];
  for (let zone = first; zone <= last && zone < first + 8; zone += 1) {
    features.push(...zoneLines(zone, b, step));
    const edge = zone * 6 - 180;
    if (edge > b.west && edge < b.east) {
      features.push(line([{ latitude: b.south, longitude: edge }, { latitude: b.north, longitude: edge }], { kind: 'zone', value: zone, step }));
    }
  }
  return { type: 'FeatureCollection', features };
}

/** Emprise élargie et alignée : la grille n'est recalculée que lorsque la vue en sort. */
export function snapBounds({ west, south, east, north }: Bounds): Bounds {
  const unit = 2 ** Math.ceil(Math.log2(Math.max(east - west, north - south, 1e-4)));
  const down = (v: number) => Math.floor(v / (unit / 2)) * (unit / 2);
  const up = (v: number) => Math.ceil(v / (unit / 2)) * (unit / 2);
  return { west: down(west), south: down(south), east: up(east), north: up(north) };
}
