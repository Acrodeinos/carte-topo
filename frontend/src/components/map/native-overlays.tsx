import { LineLayer, ShapeSource } from '@maplibre/maplibre-react-native';

import { GRID_COLOR, GRID_WIDTH, TRACK_COLOR, TRACK_WIDTH, type MapOverlays } from './overlay-style';

/** Grille MGRS et traces sur la carte native. */
export function NativeOverlays({ grid, tracks, opacity }: MapOverlays) {
  const round = { lineCap: 'round', lineJoin: 'round', lineOpacity: opacity } as const;
  return (
    <>
      <ShapeSource id="ct-grid" shape={grid}>
        <LineLayer id="ct-grid-line" style={{ ...round, lineColor: GRID_COLOR, lineWidth: [...GRID_WIDTH] as never }} />
      </ShapeSource>
      <ShapeSource id="ct-tracks" shape={tracks}>
        <LineLayer id="ct-tracks-line" style={{ ...round, lineColor: TRACK_COLOR, lineWidth: TRACK_WIDTH }} />
      </ShapeSource>
    </>
  );
}
