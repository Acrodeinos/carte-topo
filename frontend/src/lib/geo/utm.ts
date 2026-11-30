/**
 * Projection UTM (WGS 84) aller-retour, formules de Snyder (précision centimétrique en France).
 * Vérifié : 48.07734 N / 7.35820 E → 32U 377714 E 5326200 N.
 */
export interface LatLng { latitude: number; longitude: number }
export interface Utm { zone: number; band: string; easting: number; northing: number }

const A = 6378137;
const F = 1 / 298.257223563;
export const E2 = F * (2 - F);
const EP2 = E2 / (1 - E2);
const K0 = 0.9996;
const D = Math.PI / 180;
const BANDS = 'CDEFGHJKLMNPQRSTUVWX';

export function utmZone(p: LatLng): number {
  let z = Math.floor((p.longitude + 180) / 6) + 1;
  if (p.latitude >= 56 && p.latitude < 64 && p.longitude >= 3 && p.longitude < 12) z = 32;
  // Svalbard : fuseaux 31X, 33X, 35X et 37X élargis (les fuseaux pairs n'y existent pas)
  if (p.latitude >= 72 && p.latitude < 84 && p.longitude >= 0 && p.longitude < 42) {
    z = p.longitude < 9 ? 31 : p.longitude < 21 ? 33 : p.longitude < 33 ? 35 : 37;
  }
  return Math.min(Math.max(z, 1), 60);
}

export function latBand(lat: number): string {
  return BANDS[Math.min(Math.max(Math.floor((lat + 80) / 8), 0), BANDS.length - 1)];
}

export function toUtm(p: LatLng, forceZone?: number): Utm {
  const zone = forceZone ?? utmZone(p);
  const lat = p.latitude * D;
  const lon0 = (zone * 6 - 183) * D;
  const e4 = E2 * E2, e6 = e4 * E2;
  const n = A / Math.sqrt(1 - E2 * Math.sin(lat) ** 2);
  const t = Math.tan(lat) ** 2;
  const c = EP2 * Math.cos(lat) ** 2;
  const a = Math.cos(lat) * (p.longitude * D - lon0);
  const m = A * ((1 - E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * lat
    - ((3 * E2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * lat)
    + ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * lat)
    - ((35 * e6) / 3072) * Math.sin(6 * lat));
  const easting = K0 * n * (a + ((1 - t + c) * a ** 3) / 6
    + ((5 - 18 * t + t * t + 72 * c - 58 * EP2) * a ** 5) / 120) + 500_000;
  let northing = K0 * (m + n * Math.tan(lat) * ((a * a) / 2 + ((5 - t + 9 * c + 4 * c * c) * a ** 4) / 24
    + ((61 - 58 * t + t * t + 600 * c - 330 * EP2) * a ** 6) / 720));
  if (p.latitude < 0) northing += 10_000_000;
  return { zone, band: latBand(p.latitude), easting, northing };
}

export function fromUtm(zone: number, north: boolean, easting: number, northing: number): LatLng {
  const e4 = E2 * E2, e6 = e4 * E2;
  const x = easting - 500_000;
  const y = north ? northing : northing - 10_000_000;
  const lon0 = (zone * 6 - 183) * D;
  const mu = y / K0 / (A * (1 - E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256));
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));
  const p1 = mu + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu)
    + ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu)
    + ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) + ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);
  const c1 = EP2 * Math.cos(p1) ** 2;
  const t1 = Math.tan(p1) ** 2;
  const n1 = A / Math.sqrt(1 - E2 * Math.sin(p1) ** 2);
  const r1 = (A * (1 - E2)) / (1 - E2 * Math.sin(p1) ** 2) ** 1.5;
  const d = x / (n1 * K0);
  const lat = p1 - ((n1 * Math.tan(p1)) / r1) * ((d * d) / 2
    - ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * EP2) * d ** 4) / 24
    + ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * EP2 - 3 * c1 * c1) * d ** 6) / 720);
  const lon = lon0 + (d - ((1 + 2 * t1 + c1) * d ** 3) / 6
    + ((5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * EP2 + 24 * t1 * t1) * d ** 5) / 120) / Math.cos(p1);
  return { latitude: lat / D, longitude: lon / D };
}
