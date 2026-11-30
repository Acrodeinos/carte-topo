import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { body, condensed } from '@/constants/fonts';
import { Layout, Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Marker } from '@/state/markers-store';
import { ScaleBar } from './scale-bar';

export interface Draft { m: Omit<Marker, 'updatedAt'>; isNew: boolean }

interface Props {
  notice: string | null;
  marking: boolean;
  metersPerPoint: number;
  /** Distance du bas de l'écran au haut de la barre d'onglets. */
  tabInset: number;
  onDismissNotice: () => void;
  onPlaceHere: () => void;
  onLocate: () => void;
}

/**
 * Bas de la carte (white paper §5.1) : échelle L 12 / B 116, « Ma position » R 12 / B 112
 * (cercle 48 plein ambre, icône `bg`), message éventuel et « POSER AU RÉTICULE » en mode marquer.
 */
export function MapBottom(p: Props) {
  const theme = useTheme();
  const bottom = (offset: number) => p.tabInset + offset - Layout.tabBar;
  return (
    <>
      <View style={[styles.scale, { bottom: bottom(Layout.scaleBottom) }]} pointerEvents="none">
        <ScaleBar metersPerPoint={p.metersPerPoint} />
      </View>
      <Pressable onPress={p.onLocate} accessibilityRole="button" accessibilityLabel="Ma position"
        style={[styles.locate, { bottom: bottom(Layout.locateBottom), backgroundColor: theme.accent }]}>
        <Icon name="locate" size={22} color={theme.bg} />
      </Pressable>
      <View style={[styles.center, { bottom: bottom(Layout.locateBottom + 72) }]} pointerEvents="box-none">
        {p.notice && (
          <Pressable onPress={p.onDismissNotice} style={[styles.notice, { backgroundColor: theme.panel, borderColor: theme.stroke }]}>
            <Text style={[body(15), { color: theme.text }]}>{p.notice}</Text>
          </Pressable>
        )}
        {p.marking && (
          <Pressable onPress={p.onPlaceHere} accessibilityRole="button" style={[styles.place, { backgroundColor: theme.accent }]}>
            <Text style={[condensed(15, 'bold', 1), { color: theme.bg }]}>POSER AU RÉTICULE</Text>
          </Pressable>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  scale: { position: 'absolute', left: Layout.edge },
  locate: { position: 'absolute', right: Layout.edge, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', left: Layout.edge, right: Layout.edge, alignItems: 'center', gap: 8 },
  notice: { alignSelf: 'stretch', padding: 12, borderRadius: Radius.card, borderWidth: 1 },
  place: { minHeight: 44, paddingHorizontal: 18, borderRadius: Radius.input, justifyContent: 'center' },
});
