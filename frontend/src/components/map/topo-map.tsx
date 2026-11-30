import {
  Camera, MapView, MarkerView, RasterLayer, RasterSource, UserLocation, type CameraRef,
} from '@maplibre/maplibre-react-native';
import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';

import { FRANCE_BOUNDS, LAYERS, tileUrl } from '@/lib/ign-layers';
import { localTileTemplate } from '@/lib/offline/tile-store';
import { MarkerPin } from './marker-pin';
import { MAX_ZOOM, MIN_ZOOM, metersPerPixel, type TopoMapProps } from './map-types';

/** Style vide : seules les couches IGN (raster) sont affichées, rien ne dépend d'un autre fournisseur. */
const BLANK_STYLE = { version: 8, sources: {}, layers: [{ id: 'fond', type: 'background', paint: { 'background-color': '#eef0f4' } }] };

type Feature = {
  geometry?: { coordinates?: number[] };
  properties?: { zoomLevel?: number; heading?: number; visibleBounds?: number[][] };
};

/**
 * Carte IGN native (iOS / Android) — MapLibre.
 * Glisser = se déplacer, pincer à 2 doigts = zoom, limitée à la France métropolitaine + Corse.
 */
export function TopoMap(props: TopoMapProps) {
  const camera = useRef<CameraRef>(null);
  const [w, s, e, n] = FRANCE_BOUNDS;
  const bottomToTop = [...props.layers].reverse().filter((l) => l.on && l.opacity > 0);

  useEffect(() => {
    if (!props.focus) return;
    // Seulement les valeurs définies (une clé à undefined peut fausser l'animation de caméra)
    camera.current?.setCamera({
      centerCoordinate: [props.focus.center.longitude, props.focus.center.latitude],
      animationDuration: 600,
      ...(props.focus.zoom !== undefined ? { zoomLevel: props.focus.zoom } : {}),
      ...(props.focus.resetNorth ? { heading: 0 } : {}),
    });
  }, [props.focus]);

  const report = (f: Feature) => {
    const c = f.geometry?.coordinates;
    if (!c || !props.onViewChange) return;
    const zoom = f.properties?.zoomLevel ?? props.initial.zoom;
    const [ne, sw] = f.properties?.visibleBounds ?? [];
    props.onViewChange({
      center: { latitude: c[1], longitude: c[0] },
      zoom,
      bounds: ne && sw ? { west: sw[0], south: sw[1], east: ne[0], north: ne[1] } : null,
      metersPerPoint: metersPerPixel(c[1], zoom),
      heading: f.properties?.heading ?? 0,
    });
  };
  /** Coordonnées d'un événement d'appui (GeoJSON Point) ; [0, 0] si géométrie inattendue. */
  const toLatLng = (f: { geometry: unknown }) => {
    const g = f.geometry as { type?: string; coordinates?: number[] } | null;
    const c = g?.type === 'Point' && Array.isArray(g.coordinates) ? g.coordinates : [0, 0];
    return { latitude: c[1], longitude: c[0] };
  };

  return (
    <MapView
      style={StyleSheet.absoluteFill}
      mapStyle={BLANK_STYLE}
      logoEnabled={false}
      attributionEnabled={false}
      compassEnabled={false}
      onRegionIsChanging={(f: Feature) => report(f)}
      onRegionDidChange={(f: Feature) => report(f)}
      onLongPress={(f) => { props.onLongPress?.(toLatLng(f)); }}
      onPress={(f) => { props.onPress?.(toLatLng(f)); }}>
      <Camera
        ref={camera}
        defaultSettings={{
          centerCoordinate: [props.initial.center.longitude, props.initial.center.latitude],
          zoomLevel: props.initial.zoom,
        }}
        minZoomLevel={MIN_ZOOM}
        maxZoomLevel={MAX_ZOOM}
        maxBounds={{ sw: [w, s], ne: [e, n] }}
      />
      {bottomToTop.map((l) => {
        const def = LAYERS.find((d) => d.id === l.id)!;
        // Hors ligne : fichiers locaux, agrandis au-delà du dernier niveau téléchargé
        const localMax = props.offline?.[l.id];
        const local = localMax !== undefined && localTileTemplate ? localTileTemplate(l.id) : null;
        const key = `ign-${l.id}${local ? '-local' : ''}`;
        return (
          <RasterSource key={key} id={key} tileUrlTemplates={[local ?? tileUrl(def)]} tileSize={256}
            minZoomLevel={def.minZoom} maxZoomLevel={local ? localMax : def.maxZoom}>
            <RasterLayer id={`${key}-layer`} style={{ rasterOpacity: l.opacity }} />
          </RasterSource>
        );
      })}
      {props.user ? <UserLocation visible /> : null}
      {props.markers.map((m) => (
        <MarkerView key={m.id} coordinate={[m.longitude, m.latitude]} anchor={{ x: 0, y: 0.5 }}>
          <MarkerPin marker={m} onPress={() => props.onMarkerPress?.(m)} />
        </MarkerView>
      ))}
    </MapView>
  );
}
