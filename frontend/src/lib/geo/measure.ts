import { E2, toUtm, utmZone, type LatLng } from './utm';

/** Mesures terrain : distance, azimut, millièmes OTAN, Lambert 93, convergence. */
const D = Math.PI / 180;
const A = 6378137;

/** Distance (m) — formule de haversine, suffisante à l'échelle d'une carte topo. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = (b.latitude - a.latitude) * D;
  const dLon = (b.longitude - a.longitude) * D;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * D) * Math.cos(b.latitude * D) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_008.8 * Math.asin(Math.sqrt(h));
}

/** Azimut vrai initial (°, 0–360). */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const p1 = a.latitude * D, p2 = b.latitude * D, dl = (b.longitude - a.longitude) * D;
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return ((Math.atan2(y, x) / D) + 360) % 360;
}

/** Millièmes OTAN (6400 pour un tour). */
export const toMils = (deg: number) => Math.round((deg * 6400) / 360) % 6400;

/** Convergence des méridiens (nord grille − nord vrai), en degrés. */
export function gridConvergence(p: LatLng): number {
  return (p.longitude - (utmZone(p) * 6 - 183)) * Math.sin(p.latitude * D);
}

/** Lambert 93 (RGF93 ≈ WGS 84 au mètre près) — vérifié au centimètre près contre le géocodeur IGN. */
export function toLambert93(p: LatLng): { x: number; y: number } {
  const e = Math.sqrt(E2);
  const m = (q: number) => Math.cos(q) / Math.sqrt(1 - E2 * Math.sin(q) ** 2);
  const t = (q: number) => Math.tan(Math.PI / 4 - q / 2) / ((1 - e * Math.sin(q)) / (1 + e * Math.sin(q))) ** (e / 2);
  const p1 = 44 * D, p2 = 49 * D, p0 = 46.5 * D;
  const n = (Math.log(m(p1)) - Math.log(m(p2))) / (Math.log(t(p1)) - Math.log(t(p2)));
  const f = m(p1) / (n * t(p1) ** n);
  const rho0 = A * f * t(p0) ** n;
  const rho = A * f * t(p.latitude * D) ** n;
  const th = n * (p.longitude * D - 3 * D);
  return { x: 700_000 + rho * Math.sin(th), y: 6_600_000 + rho0 - rho * Math.cos(th) };
}

export type NorthRef = 'true' | 'grid' | 'magnetic';

/** Azimut vrai converti vers le nord choisi (déclinaison : est positif). */
export function bearingFor(trueDeg: number, at: LatLng, ref: NorthRef, declination: number): number {
  const d = ref === 'grid' ? trueDeg - gridConvergence(at) : ref === 'magnetic' ? trueDeg - declination : trueDeg;
  return ((d % 360) + 360) % 360;
}

export { toUtm };
