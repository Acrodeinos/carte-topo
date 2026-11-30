import type { Track } from './transfer-types';
import type { LatLng } from './utm';

/** Lignes GeoJSON superposées à la carte (grille et traces). */
export interface LineFeature {
  type: 'Feature';
  geometry: { type: 'LineString'; coordinates: [number, number][] };
  properties: Record<string, string | number>;
}
export interface LineCollection { type: 'FeatureCollection'; features: LineFeature[] }

export const line = (points: LatLng[], properties: LineFeature['properties']): LineFeature => ({
  type: 'Feature',
  geometry: { type: 'LineString', coordinates: points.map((p) => [p.longitude, p.latitude]) },
  properties,
});

export const tracksToLines = (tracks: Track[]): LineCollection => ({
  type: 'FeatureCollection',
  features: tracks.flatMap((t) => t.segments.map((s) => line(s, { kind: 'track', name: t.name }))),
});
