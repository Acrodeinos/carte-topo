import 'maplibre-gl/dist/maplibre-gl.css';

import type { Map as MlMap, Marker as MlMarker } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';

import { FRANCE_BOUNDS, LAYERS, tileUrl } from '@/lib/ign-layers';
import { KIND_GLYPH } from './marker-pin';
import { MAX_ZOOM, MIN_ZOOM, metersPerPixel, type TopoMapProps } from './map-types';

type Ml = typeof import('maplibre-gl');

/** Carte IGN Web (SPA) — maplibre-gl chargé à la demande (compatible rendu statique Expo). */
export function TopoMap(props: TopoMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const lib = useRef<Ml | null>(null);
  const cb = useRef(props);
  const [ready, setReady] = useState(false);
  // Derniers callbacks pour les écouteurs maplibre (mis à jour après rendu, pas pendant)
  useEffect(() => { cb.current = props; });

  useEffect(() => {
    let cancelled = false;
    import('maplibre-gl').then((ml) => {
      if (cancelled || !box.current) return;
      lib.current = ml;
      const bottomToTop = [...LAYERS].reverse();
      const m = new ml.Map({
        container: box.current,
        center: [cb.current.initial.center.longitude, cb.current.initial.center.latitude],
        zoom: cb.current.initial.zoom, minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM,
        maxBounds: [[FRANCE_BOUNDS[0], FRANCE_BOUNDS[1]], [FRANCE_BOUNDS[2], FRANCE_BOUNDS[3]]],
        attributionControl: false,
        style: {
          version: 8,
          sources: Object.fromEntries(bottomToTop.map((d) => [d.id, { type: 'raster' as const, tiles: [tileUrl(d)], tileSize: 256, minzoom: d.minZoom, maxzoom: d.maxZoom }])),
          layers: [
            { id: 'fond', type: 'background', paint: { 'background-color': '#eef0f4' } },
            ...bottomToTop.map((d) => ({ id: d.id, type: 'raster' as const, source: d.id, layout: { visibility: 'none' as const } })),
          ],
        },
      });
      const report = () => {
        const c = m.getCenter();
        cb.current.onViewChange?.({ center: { latitude: c.lat, longitude: c.lng }, zoom: m.getZoom(), metersPerPoint: metersPerPixel(c.lat, m.getZoom()), heading: m.getBearing() });
      };
      m.on('move', report);
      m.on('click', (e) => cb.current.onPress?.({ latitude: e.lngLat.lat, longitude: e.lngLat.lng }));
      m.on('contextmenu', (e) => cb.current.onLongPress?.({ latitude: e.lngLat.lat, longitude: e.lngLat.lng }));
      m.on('load', () => { report(); setReady(true); });
      map.current = m;
    });
    return () => { cancelled = true; map.current?.remove(); map.current = null; };
  }, []);

  // Couches : visibilité + opacité, sans recréer la carte
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    props.layers.forEach((l) => {
      if (!m.getLayer(l.id)) return;
      m.setLayoutProperty(l.id, 'visibility', l.on && l.opacity > 0 ? 'visible' : 'none');
      m.setPaintProperty(l.id, 'raster-opacity', l.opacity);
    });
  }, [props.layers, ready]);

  // Repères : éléments HTML (légende lisible, clic = fiche), texte injecté via textContent
  useEffect(() => {
    const m = map.current, ml = lib.current;
    if (!ready || !m || !ml) return;
    const pins: MlMarker[] = props.markers.map((mk) => {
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
      el.addEventListener('click', (ev) => { ev.stopPropagation(); cb.current.onMarkerPress?.(mk); });
      return new ml.Marker({ element: el, anchor: 'left' }).setLngLat([mk.longitude, mk.latitude]).addTo(m);
    });
    return () => pins.forEach((p) => p.remove());
  }, [props.markers, ready]);

  useEffect(() => {
    const f = props.focus;
    if (!ready || !f || !map.current) return;
    map.current.flyTo({ center: [f.center.longitude, f.center.latitude], zoom: f.zoom, bearing: f.resetNorth ? 0 : undefined, duration: 600 });
  }, [props.focus, ready]);

  return <div ref={box} style={{ position: 'absolute', inset: 0 }} />;
}
