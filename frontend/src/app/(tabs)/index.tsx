import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CoordStrip } from '@/components/map/coord-strip';
import { Crosshair } from '@/components/map/crosshair';
import { MapBottom, type Draft } from '@/components/map/map-bottom';
import { MapTools } from '@/components/map/map-tools';
import type { MapView } from '@/components/map/map-types';
import { SearchBar } from '@/components/map/search-bar';
import { TopoMap } from '@/components/map/topo-map';
import { MarkerEditor } from '@/components/markers/marker-editor';
import { SyncBadge } from '@/components/markers/sync-badge';
import { BottomTabInset, Layout } from '@/constants/theme';
import { useOfflineTiles } from '@/hooks/use-offline-tiles';
import { useTheme } from '@/hooks/use-theme';
import { useUserLocation } from '@/hooks/use-user-location';
import type { LatLng } from '@/lib/geo/utm';
import { useFocus } from '@/state/focus-context';
import { useMarkers } from '@/state/markers-context';
import { newId } from '@/state/markers-store';
import { useSettings } from '@/state/settings-context';

const START = { center: { latitude: 48.07734, longitude: 7.3582 }, zoom: 15 };

/** Écran Carte (white paper §5.1) : carte IGN plein écran, recherche, coordonnées, pin, réticule, échelle, position. */
export default function MapScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, update } = useSettings();
  const { markers, save, remove } = useMarkers();
  const { position, state: locState, request } = useUserLocation();
  const { focus, focusOn, reportView } = useFocus();
  const router = useRouter();
  const offline = useOfflineTiles();
  const [view, setView] = useState<MapView>({ center: START.center, zoom: START.zoom, bounds: null, metersPerPoint: 1, heading: 0 });
  const [marking, setMarking] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // y 58 sous la Dynamic Island ; sur le Web la barre d'onglets est en bas (92), comme sur iPhone
  const top = Platform.OS === 'web' ? Layout.top : Math.max(insets.top, 20);
  const tabInset = Platform.OS === 'web' ? Layout.tabBar : insets.bottom + BottomTabInset;
  const newMarker = (at: LatLng) => setDraft({ m: { id: newId(), legend: '', kind: 'point', ...at }, isNew: true });
  const locate = async () => {
    const here = position ?? (await request());
    if (here) focusOn({ center: here, zoom: Math.max(view.zoom, 16) });
    else setNotice(locState === 'denied'
      ? 'Position refusée : autorisez la localisation dans les réglages du téléphone.'
      : 'Position indisponible pour le moment.');
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.paper }]}>
      <TopoMap
        layers={settings.layers}
        markers={settings.showMarkers ? markers : []}
        initial={START}
        focus={focus}
        user={position}
        offline={offline}
        onViewChange={(v) => { setView(v); reportView(v); }}
        onLongPress={newMarker}
        onPress={marking ? newMarker : undefined}
        onMarkerPress={(m) => setDraft({ m, isNew: false })}
      />
      <Crosshair />
      <View style={[styles.top, { top }]} pointerEvents="box-none">
        <SearchBar onGo={(to) => focusOn({ center: to, zoom: 16 })} />
        <CoordStrip center={view.center} format={settings.coordFormat} onCycle={(f) => update({ coordFormat: f })} />
        <SyncBadge />
      </View>
      <View style={[styles.tools, { top: top + Layout.toolsTop - Layout.top }]}>
        <MapTools marking={marking} heading={view.heading} onToggleMark={() => setMarking((v) => !v)}
          onOffline={() => router.push('/offline')}
          onNorth={() => focusOn({ center: view.center, resetNorth: true })}
          onFrance={() => focusOn({ center: { latitude: 46.6, longitude: 2.4 }, zoom: 5.2 })} />
      </View>
      {!draft && (
        <MapBottom notice={notice} marking={marking} metersPerPoint={view.metersPerPoint} tabInset={tabInset}
          onDismissNotice={() => setNotice(null)} onPlaceHere={() => newMarker(view.center)} onLocate={locate} />
      )}
      {draft && (
        <View style={[styles.sheet, { bottom: tabInset }]}>
          <MarkerEditor key={draft.m.id} draft={draft.m} isNew={draft.isNew} format={settings.coordFormat}
            onSave={(m) => { save(m); setDraft(null); }}
            onDelete={draft.isNew ? undefined : () => { remove(draft.m.id); setDraft(null); }}
            onClose={() => setDraft(null)} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { position: 'absolute', left: Layout.edge, right: Layout.edge, gap: 8 },
  tools: { position: 'absolute', right: Layout.edge },
  sheet: { position: 'absolute', left: 0, right: 0 },
});
