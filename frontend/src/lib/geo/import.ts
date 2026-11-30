import { newId } from '../../state/markers-store';
import { readGpx, readKml } from './import-xml';
import {
  compact, MAX_FILE_CHARS, MAX_MARKERS, MAX_TRACK_POINTS, toAltitude, toId, toPoint, toPosition, toText, toTime,
  type ImportResult, type TrackPoint,
} from './transfer-types';
import { findAll, parseXml } from './xml';

/** Import GPX / KML / GeoJSON (format reconnu au contenu), tolérant et borné. */
export class ImportError extends Error {}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function readFeature(feature: Json, out: ImportResult) {
  const geometry = isObject(feature.geometry) ? feature.geometry : feature;
  const props = isObject(feature.properties) ? feature.properties : {};
  const type = String(geometry.type);
  const coords = list(geometry.coordinates);
  if (type === 'Point' || type === 'MultiPoint') {
    for (const c of (type === 'Point' ? [coords] : coords).map(list)) {
      const m = toPoint({
        id: props.id ?? feature.id, kind: props.kind ?? props.category,
        legend: props.name ?? props.title ?? props.nom, description: props.description ?? props.desc,
        altitude: c[2], time: props.time ?? props.timestamp,
      }, c[1], c[0]);
      if (m) out.markers.push(m);
      else out.skipped += 1;
    }
  } else if (type === 'LineString' || type === 'MultiLineString') {
    const times = type === 'LineString' ? [list(props.coordTimes)] : list(props.coordTimes).map(list);
    const segments = (type === 'LineString' ? [coords] : coords.map(list)).map((line, s) => {
      const points: TrackPoint[] = [];
      line.slice(0, MAX_TRACK_POINTS).map(list).forEach((c, i) => {
        const at = toPosition(c[1], c[0]);
        if (at) points.push(compact({ ...at, altitude: toAltitude(c[2]), time: toTime(times[s]?.[i]) }));
        else out.skipped += 1;
      });
      return points;
    }).filter((s) => s.length > 1);
    if (segments.length) out.tracks.push({ id: toId(props.id) ?? newId(), name: toText(props.name, 120) ?? 'Trace', segments });
  } else out.skipped += 1;
}

function readGeoJson(text: string): ImportResult {
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new ImportError('Fichier GeoJSON illisible.'); }
  if (!isObject(data)) throw new ImportError('Fichier GeoJSON illisible.');
  const features = data.type === 'FeatureCollection' ? list(data.features) : [data];
  const out: ImportResult = { markers: [], tracks: [], skipped: 0 };
  for (const f of features) {
    if (isObject(f)) readFeature(f, out);
    else out.skipped += 1;
  }
  return out;
}

export function importData(raw: string): ImportResult {
  if (raw.length > MAX_FILE_CHARS) throw new ImportError('Fichier trop volumineux (10 Mo maximum).');
  const text = raw.replace(/^\uFEFF/, '').trim();
  let out: ImportResult;
  if (text.startsWith('{')) out = readGeoJson(text);
  else {
    const root = parseXml(text);
    if (findAll(root, 'gpx').length) out = readGpx(root);
    else if (findAll(root, 'kml').length) out = readKml(root);
    else throw new ImportError('Format non reconnu : GPX, KML ou GeoJSON attendu.');
  }
  if (out.markers.length > MAX_MARKERS) {
    out.skipped += out.markers.length - MAX_MARKERS;
    out.markers.length = MAX_MARKERS;
  }
  return out;
}
