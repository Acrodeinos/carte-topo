import type { LineCollection } from '@/lib/geo/lines';

/** Superpositions vectorielles communes aux cartes Web et native. */
export interface MapOverlays {
  grid: LineCollection;
  tracks: LineCollection;
  /** 0 à 1. */
  opacity: number;
}

/** Bleu de carroyage du white paper ; traces en orange vif, lisibles sur tous les fonds. */
export const GRID_COLOR = '#1F4E7A';
export const TRACK_COLOR = '#D9480F';
export const TRACK_WIDTH = 3.5;
/** Largeur selon la nature de la ligne (expression de style MapLibre). */
export const GRID_WIDTH = ['match', ['get', 'kind'], 'zone', 3.5, 'major', 2.2, 1.2] as const;
