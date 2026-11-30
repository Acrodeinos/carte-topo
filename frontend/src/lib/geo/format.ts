import { toMgrs } from './mgrs';
import { toLambert93, toMils, type NorthRef } from './measure';
import { toUtm, type LatLng } from './utm';

/** Formats d'affichage des coordonnées et des mesures (français, chiffres groupés). */
export type CoordFormat = 'MGRS' | 'UTM' | 'WGS84' | 'L93';
export const COORD_FORMATS: CoordFormat[] = ['MGRS', 'UTM', 'WGS84', 'L93'];
export const COORD_LABELS: Record<CoordFormat, string> = { MGRS: 'MGRS', UTM: 'UTM', WGS84: 'WGS84', L93: 'Lambert 93' };

const grouped = (v: number) => Math.round(v).toLocaleString('fr-FR').replace(/\u202F|\u00A0/g, ' ');

export function formatCoord(p: LatLng, f: CoordFormat): string {
  switch (f) {
    case 'MGRS': return toMgrs(p);
    case 'UTM': {
      const u = toUtm(p);
      return `${u.zone}${u.band} ${Math.round(u.easting)} E ${Math.round(u.northing)} N`;
    }
    case 'WGS84':
      return `${Math.abs(p.latitude).toFixed(5)}° ${p.latitude >= 0 ? 'N' : 'S'} · ${Math.abs(p.longitude).toFixed(5)}° ${p.longitude >= 0 ? 'E' : 'O'}`;
    case 'L93': {
      const l = toLambert93(p);
      return `X ${grouped(l.x)} · Y ${grouped(l.y)}`;
    }
  }
}

export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(m < 10_000 ? 2 : 1).replace('.', ',')} km`;
}

export type AngleUnit = 'deg' | 'mil' | 'both';
const NORTH_LETTER: Record<NorthRef, string> = { true: 'V', grid: 'G', magnetic: 'M' };

/** « 325° · 5778 mil M » selon l'unité et le nord de référence. */
export function formatBearing(deg: number, unit: AngleUnit, ref: NorthRef): string {
  const d = `${Math.round(deg) % 360}°`;
  const mil = `${toMils(deg)} mil`;
  const text = unit === 'deg' ? d : unit === 'mil' ? mil : `${d} · ${mil}`;
  return `${text} ${NORTH_LETTER[ref]}`;
}

/** Échelle approximative affichée (1 pt écran ≈ 0,156 mm). */
export function scaleDenominator(metersPerPixel: number): number {
  const raw = metersPerPixel / 0.000156;
  const nice = [1250, 2500, 5000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 4_000_000];
  return nice.reduce((a, b) => (Math.abs(b - raw) < Math.abs(a - raw) ? b : a));
}

export const formatScale = (den: number) => `1:${grouped(den)}`;
