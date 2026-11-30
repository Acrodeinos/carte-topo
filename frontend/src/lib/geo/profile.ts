import { distanceMeters } from './measure';
import type { Track } from './transfer-types';

/** Distance, dénivelés et profil altimétrique d'une trace. */
export interface ProfileSample { distance: number; altitude: number }
export interface TrackStats {
  /** Mètres, sans compter les coupures entre segments. */
  distance: number;
  gain: number;
  loss: number;
  min: number | null;
  max: number | null;
  samples: ProfileSample[];
}

/** Variation minimale prise en compte : filtre le bruit d'altitude des GPS. */
export const ALTITUDE_NOISE_M = 3;

export function trackStats(track: Track): TrackStats {
  const stats: TrackStats = { distance: 0, gain: 0, loss: 0, min: null, max: null, samples: [] };
  for (const segment of track.segments) {
    let reference: number | null = null;
    segment.forEach((p, i) => {
      if (i > 0) stats.distance += distanceMeters(segment[i - 1], p);
      const altitude = p.altitude;
      if (altitude === undefined) return;
      stats.samples.push({ distance: stats.distance, altitude });
      stats.min = Math.min(stats.min ?? altitude, altitude);
      stats.max = Math.max(stats.max ?? altitude, altitude);
      if (reference === null) reference = altitude;
      else if (Math.abs(altitude - reference) >= ALTITUDE_NOISE_M) {
        if (altitude > reference) stats.gain += altitude - reference;
        else stats.loss += reference - altitude;
        reference = altitude;
      }
    });
  }
  return stats;
}

/** Réduit le nombre de points tracés en gardant les extrémités. */
export function thin<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  return Array.from({ length: max }, (_, i) => items[Math.round((i * (items.length - 1)) / (max - 1))]);
}

/** Centre et zoom qui cadrent la trace. */
export function trackView(track: Track) {
  let west = 180, east = -180, south = 90, north = -90;
  for (const p of track.segments.flat()) {
    west = Math.min(west, p.longitude); east = Math.max(east, p.longitude);
    south = Math.min(south, p.latitude); north = Math.max(north, p.latitude);
  }
  const span = Math.max(east - west, (north - south) * 1.5, 0.002);
  return {
    center: { latitude: (south + north) / 2, longitude: (west + east) / 2 },
    zoom: Math.min(Math.max(Math.log2(360 / span) - 1, 5), 16),
  };
}
