import { useMemo } from 'react';

import type { MapView } from '@/components/map/map-types';
import { tracksToLines } from '@/lib/geo/lines';
import { gridStep, mgrsGrid, snapBounds } from '@/lib/geo/mgrs-grid';
import { useSettings } from '@/state/settings-context';
import { useTracks } from '@/state/tracks-context';

/** Grille et traces à superposer ; la grille n'est recalculée qu'en sortant de la zone déjà tracée. */
export function useMapOverlays({ bounds, zoom }: MapView) {
  const { settings } = useSettings();
  const { tracks } = useTracks();
  const step = settings.showGrid ? gridStep(zoom) : null;
  const key = step !== null && bounds ? JSON.stringify(snapBounds(bounds)) : null;

  // La clé et le pas suffisent : le zoom exact ne change pas le tracé à pas constant
  const grid = useMemo(
    () => mgrsGrid(key ? JSON.parse(key) : { west: 0, south: 0, east: 0, north: 0 },
      step === null ? 0 : step >= 100_000 ? 6 : step >= 10_000 ? 9 : step >= 1_000 ? 12 : 15),
    [key, step],
  );
  const trackLines = useMemo(() => tracksToLines(settings.showTracks ? tracks : []), [tracks, settings.showTracks]);

  return useMemo(() => ({ grid, tracks: trackLines, opacity: settings.overlayOpacity }), [grid, trackLines, settings.overlayOpacity]);
}
