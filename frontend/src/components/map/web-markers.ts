import type { Map as MlMap } from 'maplibre-gl';

import type { Marker } from '@/state/markers-store';
import { KIND_GLYPH } from './marker-pin';

/**
 * Repères Web : éléments HTML (légende lisible, clic = fiche), texte injecté via `textContent`.
 * Renvoie la fonction qui les retire.
 */
export function addWebMarkers(
  ml: typeof import('maplibre-gl'), map: MlMap, markers: Marker[], onPress: (m: Marker) => void
) {
  const pins = markers.map((mk) => {
    const el = document.createElement('button');
    el.className = 'ct-pin';
    el.setAttribute('aria-label', `Repère ${mk.legend}`);
    const sq = document.createElement('span');
    sq.className = `ct-sq ct-${mk.kind}`;
    sq.textContent = KIND_GLYPH[mk.kind];
    const tx = document.createElement('span');
    tx.className = 'ct-tx';
    tx.textContent = mk.legend;
    el.append(sq, tx);
    el.addEventListener('click', (ev) => { ev.stopPropagation(); onPress(mk); });
    return new ml.Marker({ element: el, anchor: 'left' }).setLngLat([mk.longitude, mk.latitude]).addTo(map);
  });
  return () => pins.forEach((p) => p.remove());
}
