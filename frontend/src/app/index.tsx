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
import { SyncBadge } from '@/components/markers/sync-badge';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useUserLocation } from '@/hooks/use-user-location';
import type { LatLng } from '@/lib/geo/utm';
import { useFocus } from '@/state/focus-context';
import { useMarkers } from '@/state/markers-context';
import { newId } from '@/state/markers-store';
import { useSettings } from '@/state/settings-context';

const START = { center: { latitude: 48.07734, longitude: 7.3582 }, zoom: 15 };

/** Écran Carte : carte IGN plein écran, réticule, coordonnées, recherche, pin (repères), position GPS. */
export default function MapScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, update } = useSettings();
  const { markers, save, remove } = useMarkers();
  const { position, state: locState, request } = useUserLocation();
  const { focus, focusOn } = useFocus();
  const [view, setView] = useState<MapView>({ center: START.center, zoom: START.zoom, metersPerPoint: 1, heading: 0 });
  const [marking, setMarking] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Sur le Web, la barre d'onglets est en haut (88 px) ; sur mobile, en bas.
  const topInset = Platform.OS === 'web' ? 88 : insets.top + Spacing.two;
  const newMarker = (at: LatLng) => setDraft({ m: { id: newId(), legend: '', kind: 'point', ...at }, isNew: true });
  const locate = async () => {
    const here = position ?? (await request());
    if (here) focusOn({ center: here, zoom: Math.max(view.zoom, 16) });
    else setNotice(locState === 'denied'
      ? 'Position refusée : autorisez la localisation dans les réglages du téléphone.'
      : 'Position indisponible pour le moment.');
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.background }]}>
      <TopoMap
        layers={settings.layers}
        markers={settings.showMarkers ? markers : []}
        initial={START}
        focus={focus}
        user={position}
        onViewChange={setView}
        onLongPress={newMarker}
        onPress={marking ? newMarker : undefined}
        onMarkerPress={(m) => setDraft({ m, isNew: false })}
      />
      <Crosshair />
      <View style={[styles.top, { paddingTop: topInset }]} pointerEvents="box-none">
        <SearchBar onGo={(to) => focusOn({ center: to, zoom: 16 })} />
        <CoordStrip center={view.center} format={settings.coordFormat} metersPerPoint={view.metersPerPoint}
          onCycle={(f) => update({ coordFormat: f })} />
        <SyncBadge />
      </View>
      <View style={[styles.tools, { top: topInset + 196 }]}>
        <MapTools marking={marking} heading={view.heading} onToggleMark={() => setMarking((v) => !v)}
          onNorth={() => focusOn({ center: view.center, resetNorth: true })}
          onFrance={() => focusOn({ center: { latitude: 46.6, longitude: 2.4 }, zoom: 5.2 })} />
      </View>
      <View style={[styles.bottom, { bottom: insets.bottom + BottomTabInset + Spacing.three }]} pointerEvents="box-none">
        <MapBottom
          notice={notice} marking={marking} draft={draft} format={settings.coordFormat}
          onDismissNotice={() => setNotice(null)}
          onPlaceHere={() => newMarker(view.center)}
          onLocate={locate}
          onSave={(m) => { save(m); setDraft(null); }}
          onDelete={(id) => { remove(id); setDraft(null); }}
          onClose={() => setDraft(null)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { position: 'absolute', left: Spacing.three, right: Spacing.three, gap: Spacing.two },
  tools: { position: 'absolute', right: Spacing.three },
  bottom: { position: 'absolute', left: Spacing.three, right: Spacing.three },
});
