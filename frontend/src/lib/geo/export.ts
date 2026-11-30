import type { TrackPoint, TransferData, TransferPoint } from './transfer-types';
import { escapeXml } from './xml';

/** Générateurs GPX 1.1, KML 2.2 et GeoJSON (RFC 7946). Précision complète des nombres conservée. */
export type ExchangeFormat = 'gpx' | 'geojson' | 'kml';
export const EXCHANGE_FORMATS: ExchangeFormat[] = ['gpx', 'geojson', 'kml'];
const NS = 'https://github.com/Acrodeinos/carte-topo/ns/1';

const tag = (name: string, value: string | number | undefined) =>
  value === undefined ? '' : `<${name}>${escapeXml(String(value))}</${name}>`;

const gpxPoint = (el: string, p: TrackPoint, extra = '') =>
  `<${el} lat="${p.latitude}" lon="${p.longitude}">${tag('ele', p.altitude)}${tag('time', p.time)}${extra}</${el}>`;

export function toGpx({ markers, tracks }: TransferData): string {
  const wpt = markers.map((m) => gpxPoint('wpt', m, tag('name', m.legend) + tag('desc', m.description) + tag('type', m.kind)
    + (m.id ? `<extensions>${tag('ct:id', m.id)}</extensions>` : '')));
  const trk = tracks.map((t) => `<trk>${tag('name', t.name)}<extensions>${tag('ct:id', t.id)}</extensions>`
    + t.segments.map((s) => `<trkseg>${s.map((p) => gpxPoint('trkpt', p)).join('')}</trkseg>`).join('') + '</trk>');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Carte Topo" xmlns="http://www.topografix.com/GPX/1/1" xmlns:ct="${NS}">\n${[...wpt, ...trk].join('\n')}\n</gpx>\n`;
}

const kmlCoord = (p: TrackPoint) => [p.longitude, p.latitude, p.altitude].filter((v) => v !== undefined).join(',');
const kmlData = (name: string, value: string | undefined) =>
  value === undefined ? '' : `<Data name="${name}">${tag('value', value)}</Data>`;

function kmlMarker(m: TransferPoint): string {
  return `<Placemark>${tag('name', m.legend)}${tag('description', m.description)}`
    + (m.time ? `<TimeStamp>${tag('when', m.time)}</TimeStamp>` : '')
    + `<ExtendedData>${kmlData('id', m.id)}${kmlData('kind', m.kind)}</ExtendedData>`
    + `<Point>${tag('coordinates', kmlCoord(m))}</Point></Placemark>`;
}

/** KML ne porte pas l'horodatage point par point des traces. */
export function toKml({ markers, tracks }: TransferData): string {
  const lines = tracks.map((t) => `<Placemark>${tag('name', t.name)}<ExtendedData>${kmlData('id', t.id)}</ExtendedData><MultiGeometry>`
    + t.segments.map((s) => `<LineString>${tag('coordinates', s.map(kmlCoord).join(' '))}</LineString>`).join('')
    + '</MultiGeometry></Placemark>');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Carte Topo</name>\n${[...markers.map(kmlMarker), ...lines].join('\n')}\n</Document></kml>\n`;
}

const position = (p: TrackPoint) => (p.altitude === undefined ? [p.longitude, p.latitude] : [p.longitude, p.latitude, p.altitude]);

export function toGeoJson({ markers, tracks }: TransferData): string {
  const points = markers.map((m) => ({
    type: 'Feature', geometry: { type: 'Point', coordinates: position(m) },
    properties: { id: m.id, name: m.legend, kind: m.kind, description: m.description, time: m.time },
  }));
  const lines = tracks.map((t) => ({
    type: 'Feature',
    geometry: { type: 'MultiLineString', coordinates: t.segments.map((s) => s.map(position)) },
    properties: { id: t.id, name: t.name, coordTimes: t.segments.map((s) => s.map((p) => p.time ?? null)) },
  }));
  return JSON.stringify({ type: 'FeatureCollection', features: [...points, ...lines] }, null, 2);
}

const WRITERS = { gpx: [toGpx, 'application/gpx+xml'], geojson: [toGeoJson, 'application/geo+json'], kml: [toKml, 'application/vnd.google-earth.kml+xml'] } as const;

export function exportData(format: ExchangeFormat, data: TransferData, now = new Date()) {
  const [write, mime] = WRITERS[format];
  return { name: `carte-topo-${now.toISOString().slice(0, 10)}.${format}`, mime, content: write(data) };
}
