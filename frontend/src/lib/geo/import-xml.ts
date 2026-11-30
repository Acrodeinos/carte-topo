import { newId } from '../../state/markers-store';
import {
  compact, MAX_TRACK_POINTS, toAltitude, toId, toPoint, toPosition, toText, toTime,
  type ImportResult, type TrackPoint,
} from './transfer-types';
import { child, childText, findAll, type XmlNode } from './xml';

/** Lecture GPX 1.0/1.1 et KML 2.2 : un élément invalide est compté puis ignoré. */
function collect<T>(items: T[], read: (item: T) => TrackPoint | null, out: ImportResult): TrackPoint[] {
  const points: TrackPoint[] = [];
  for (const item of items.slice(0, MAX_TRACK_POINTS)) {
    const p = read(item);
    if (p) points.push(p);
    else out.skipped += 1;
  }
  return points;
}

function addTrack(out: ImportResult, id: unknown, name: unknown, segments: TrackPoint[][]) {
  const kept = segments.filter((s) => s.length > 1);
  if (kept.length) out.tracks.push({ id: toId(id) ?? newId(), name: toText(name, 120) ?? 'Trace', segments: kept });
}

const gpxTrackPoint = (n: XmlNode): TrackPoint | null => {
  const at = toPosition(n.attrs.lat, n.attrs.lon);
  return at && compact({ ...at, altitude: toAltitude(childText(n, 'ele')), time: toTime(childText(n, 'time')) });
};

export function readGpx(root: XmlNode): ImportResult {
  const out: ImportResult = { markers: [], tracks: [], skipped: 0 };
  for (const w of findAll(root, 'wpt')) {
    const m = toPoint({
      id: childText(child(w, 'extensions'), 'id'), legend: childText(w, 'name'), kind: childText(w, 'type'),
      description: childText(w, 'desc') ?? childText(w, 'cmt'), altitude: childText(w, 'ele'), time: childText(w, 'time'),
    }, w.attrs.lat, w.attrs.lon);
    if (m) out.markers.push(m);
    else out.skipped += 1;
  }
  for (const trk of findAll(root, 'trk')) {
    addTrack(out, childText(child(trk, 'extensions'), 'id'), childText(trk, 'name'),
      findAll(trk, 'trkseg').map((s) => collect(findAll(s, 'trkpt'), gpxTrackPoint, out)));
  }
  for (const rte of findAll(root, 'rte')) {
    addTrack(out, null, childText(rte, 'name'), [collect(findAll(rte, 'rtept'), gpxTrackPoint, out)]);
  }
  return out;
}

const tuples = (text: string | undefined) => (text ?? '').trim().split(/\s+/).filter(Boolean).map((t) => t.split(','));
const kmlTrackPoint = ([lon, lat, alt]: string[]): TrackPoint | null => {
  const at = toPosition(lat, lon);
  return at && compact({ ...at, altitude: toAltitude(alt) });
};

export function readKml(root: XmlNode): ImportResult {
  const out: ImportResult = { markers: [], tracks: [], skipped: 0 };
  for (const pm of findAll(root, 'Placemark')) {
    const data = Object.fromEntries(findAll(pm, 'Data').map((d) => [d.attrs.name, childText(d, 'value')]));
    for (const point of findAll(pm, 'Point')) {
      const [lon, lat, alt] = tuples(childText(point, 'coordinates'))[0] ?? [];
      const m = toPoint({
        id: data.id, kind: data.kind, legend: childText(pm, 'name'), description: childText(pm, 'description'),
        altitude: alt, time: childText(child(pm, 'TimeStamp'), 'when'),
      }, lat, lon);
      if (m) out.markers.push(m);
      else out.skipped += 1;
    }
    addTrack(out, data.id, childText(pm, 'name'),
      findAll(pm, 'LineString').map((l) => collect(tuples(childText(l, 'coordinates')), kmlTrackPoint, out)));
  }
  return out;
}
