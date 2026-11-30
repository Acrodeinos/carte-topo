/**
 * Couches raster de la Géoplateforme IGN (WMTS public, sans clé, TileMatrixSet PM).
 * Source externe identifiée : rien n'est stocké côté serveur (souveraineté des données).
 */
export type LayerId = 'contours' | 'ortho' | 'lidar' | 'cadastre' | 'plan';

export interface LayerDef {
  id: LayerId;
  label: string;
  sub: string;
  wmts: string;
  format: 'image/png' | 'image/jpeg';
  maxZoom: number;
  minZoom: number;
  swatch: string;
}

/** Ordre de superposition, du haut vers le bas (orthophoto > LiDAR > cadastre > plan). */
export const LAYERS: LayerDef[] = [
  { id: 'contours', label: 'Courbes de niveau', sub: 'IGN · équidistance 5–10 m', wmts: 'ELEVATION.CONTOUR.LINE', format: 'image/png', minZoom: 6, maxZoom: 18, swatch: '#b9814a' },
  { id: 'ortho', label: 'Orthophoto', sub: 'IGN · photographies aériennes', wmts: 'ORTHOIMAGERY.ORTHOPHOTOS', format: 'image/jpeg', minZoom: 0, maxZoom: 19, swatch: '#5e6b45' },
  { id: 'lidar', label: 'Relief LiDAR HD', sub: 'IGN · modèle de surface, ombrage', wmts: 'IGNF_LIDAR-HD_MNS_ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW', format: 'image/png', minZoom: 0, maxZoom: 18, swatch: '#8e8a7e' },
  { id: 'cadastre', label: 'Cadastre', sub: 'IGN Parcellaire Express (PCI)', wmts: 'CADASTRALPARCELS.PARCELLAIRE_EXPRESS', format: 'image/png', minZoom: 13, maxZoom: 19, swatch: '#f6f7f9' },
  { id: 'plan', label: 'Plan IGN v2', sub: 'IGN · rues, bâti, hydrographie', wmts: 'GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', format: 'image/png', minZoom: 0, maxZoom: 19, swatch: '#f2e6c9' },
];

export interface LayerSetting { id: LayerId; on: boolean; opacity: number }

export const DEFAULT_LAYERS: LayerSetting[] = [
  { id: 'contours', on: false, opacity: 0.8 },
  { id: 'ortho', on: false, opacity: 1 },
  { id: 'lidar', on: true, opacity: 0.35 },
  { id: 'cadastre', on: true, opacity: 0.7 },
  { id: 'plan', on: true, opacity: 1 },
];

/** Gabarit d'URL de tuiles {z}/{x}/{y} compatible MapLibre (natif et web). */
export function tileUrl(def: LayerDef): string {
  const q = [
    'SERVICE=WMTS', 'REQUEST=GetTile', 'VERSION=1.0.0', `LAYER=${def.wmts}`, 'STYLE=normal',
    'TILEMATRIXSET=PM', `FORMAT=${def.format}`, 'TILEMATRIX={z}', 'TILEROW={y}', 'TILECOL={x}',
  ].join('&');
  return `https://data.geopf.fr/wmts?${q}`;
}

export const layerDef = (id: LayerId) => LAYERS.find((l) => l.id === id)!;

/** Réimpose l'ordre de l'app tout en conservant l'état/opacité enregistrés (et ajoute les nouvelles couches). */
export function normalizeLayers(saved: LayerSetting[] | null | undefined): LayerSetting[] {
  return DEFAULT_LAYERS.map((d) => saved?.find((s) => s.id === d.id) ?? d);
}

/** Emprise navigable : France métropolitaine + Corse, avec marge. [ouest, sud, est, nord] */
export const FRANCE_BOUNDS: [number, number, number, number] = [-5.8, 41.0, 10.2, 51.6];
export const ATTRIBUTION = '© IGN · Géoplateforme';
