/**
 * Oracle de test : UTM par les séries de Krüger (ordre 3, précision millimétrique).
 * Méthode indépendante des formules de Snyder utilisées par `../utm.ts`.
 */
import type { LatLng } from '../utm';

const A = 6378137;
const F = 1 / 298.257223563;
const D = Math.PI / 180;

export function krugerUtm(p: LatLng, zone: number): { easting: number; northing: number } {
  const n = F / (2 - F);
  const radius = (A / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64);
  const alpha = [
    n / 2 - (2 * n ** 2) / 3 + (5 * n ** 3) / 16,
    (13 * n ** 2) / 48 - (3 * n ** 3) / 5,
    (61 * n ** 3) / 240,
  ];
  const k = (2 * Math.sqrt(n)) / (1 + n);
  const sin = Math.sin(p.latitude * D);
  const t = Math.sinh(Math.atanh(sin) - k * Math.atanh(k * sin));
  const dl = (p.longitude - (zone * 6 - 183)) * D;
  const xi = Math.atan2(t, Math.cos(dl));
  const eta = Math.atanh(Math.sin(dl) / Math.sqrt(1 + t * t));
  let e = eta;
  let nn = xi;
  alpha.forEach((a, i) => {
    const j = 2 * (i + 1);
    e += a * Math.cos(j * xi) * Math.sinh(j * eta);
    nn += a * Math.sin(j * xi) * Math.cosh(j * eta);
  });
  const northing = 0.9996 * radius * nn;
  return { easting: 500_000 + 0.9996 * radius * e, northing: p.latitude < 0 ? northing + 10_000_000 : northing };
}
