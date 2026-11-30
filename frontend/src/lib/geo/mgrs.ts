import { fromUtm, latBand, toUtm, type LatLng } from './utm';

/** MGRS (carroyage militaire OTAN) : 48.07734 N / 7.35820 E → « 32U LU 77714 26200 ». */
const COL_SETS = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'];
const ROW_ODD = 'ABCDEFGHJKLMNPQRSTUV';
const ROW_EVEN = 'FGHJKLMNPQRSTUVABCDE';
const BANDS = 'CDEFGHJKLMNPQRSTUVWX';

export function toMgrs(p: LatLng, digits = 5): string {
  const u = toUtm(p);
  const col = COL_SETS[(u.zone - 1) % 3][(Math.floor(u.easting / 100_000) - 1 + 8) % 8];
  const row = (u.zone % 2 === 0 ? ROW_EVEN : ROW_ODD)[Math.floor(u.northing / 100_000) % 20];
  const div = 10 ** (5 - digits);
  const part = (v: number) => String(Math.floor((v % 100_000) / div)).padStart(digits, '0');
  return `${u.zone}${u.band} ${col}${row} ${part(u.easting)} ${part(u.northing)}`;
}

/** Lit « 32U LU 77713 26200 », « 32ULU7771326200 », toute précision paire ; null si invalide. */
export function parseMgrs(raw: string): LatLng | null {
  // Deux groupes de chiffres séparés mais inégaux : faute de frappe, jamais une position
  const groups = /[A-Z]\s*(\d+)\s+(\d+)\s*$/i.exec(raw.slice(0, 40));
  if (groups && groups[1].length !== groups[2].length) return null;
  const s = raw.toUpperCase().replace(/\s+/g, '').slice(0, 20);
  const m = /^(\d{1,2})([C-HJ-NP-X])([A-HJ-NP-Z])([A-HJ-NP-V])(\d*)$/.exec(s);
  if (!m) return null;
  const zone = Number(m[1]);
  const digits = m[5];
  if (zone < 1 || zone > 60 || digits.length % 2 !== 0 || digits.length > 10) return null;
  const half = digits.length / 2;
  const scale = 10 ** (5 - half);
  const e = (Number(digits.slice(0, half)) || 0) * scale;
  const n = (Number(digits.slice(half)) || 0) * scale;
  const ci = COL_SETS[(zone - 1) % 3].indexOf(m[3]);
  const ri = (zone % 2 === 0 ? ROW_EVEN : ROW_ODD).indexOf(m[4]);
  if (ci < 0 || ri < 0) return null;
  let northing = ri * 100_000 + n;
  // Ambiguïté des 2 000 km levée par la bande de latitude
  const bandLat = -80 + BANDS.indexOf(m[2]) * 8;
  const minN = toUtm({ latitude: bandLat, longitude: zone * 6 - 183 }, zone).northing;
  while (northing < minN - 100_000) northing += 2_000_000;
  return fromUtm(zone, m[2] >= 'N', (ci + 1) * 100_000 + e, northing);
}

/** Saisie libre : MGRS ou « lat, lon » en degrés décimaux. */
export function parseCoordinate(raw: string): LatLng | null {
  const mgrs = parseMgrs(raw);
  if (mgrs) return mgrs;
  const text = raw.replace(';', ',').split(',').map((p) => p.trim());
  const parts = text.map(Number);
  if (parts.length === 2 && text.every(Boolean) && parts.every(Number.isFinite) && Math.abs(parts[0]) <= 90 && Math.abs(parts[1]) <= 180) {
    return { latitude: parts[0], longitude: parts[1] };
  }
  return null;
}

export { latBand };
