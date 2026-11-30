import type { LatLng } from '@/lib/geo/utm';
import type { LayerId, LayerSetting } from '@/lib/ign-layers';
import type { Bounds } from '@/lib/offline/tile-calculator';
import type { Marker } from '@/state/markers-store';
import type { MapOverlays } from './overlay-style';

/** Vue courante de la carte, remontée à chaque déplacement. */
export interface MapView {
  center: LatLng;
  zoom: number;
  /** Emprise visible (null tant que la carte n’est pas prête). */
  bounds: Bounds | null;
  /** Mètres par point écran au centre (échelle, barre d'échelle). */
  metersPerPoint: number;
  /** Cap de la caméra en degrés (0 = nord en haut). */
  heading: number;
}

/** Demande de déplacement de caméra ; `key` change à chaque demande. */
export interface FocusRequest {
  key: number;
  center: LatLng;
  zoom?: number;
  /** true : remet aussi le nord en haut. */
  resetNorth?: boolean;
}

/** Props communes aux implémentations native (MapLibre RN) et web (maplibre-gl). */
export interface TopoMapProps {
  layers: LayerSetting[];
  markers: Marker[];
  /** Grille MGRS et traces. */
  overlays: MapOverlays;
  initial: { center: LatLng; zoom: number };
  focus?: FocusRequest | null;
  user?: LatLng | null;
  /** Natif hors ligne : niveaux disponibles dans les fichiers locaux (null : tuiles en ligne). */
  offline?: Partial<Record<LayerId, number>> | null;
  onViewChange?: (view: MapView) => void;
  onLongPress?: (at: LatLng) => void;
  /** Toucher simple (mode « marquer »). */
  onPress?: (at: LatLng) => void;
  onMarkerPress?: (marker: Marker) => void;
}

/** Mètres par pixel Web Mercator (tuiles 512 px MapLibre) au zoom donné. */
export function metersPerPixel(lat: number, zoom: number): number {
  return (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** zoom);
}

export const MIN_ZOOM = 5;
export const MAX_ZOOM = 19.5;
