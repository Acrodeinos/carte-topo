import { Pressable, StyleSheet, Text } from 'react-native';

import { mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useAltitude } from '@/hooks/use-altitude';
import { useTheme } from '@/hooks/use-theme';
import { COORD_FORMATS, formatCoord, type CoordFormat } from '@/lib/geo/format';
import type { LatLng } from '@/lib/geo/utm';

const SHORT: Record<CoordFormat, string> = { MGRS: 'MGRS', UTM: 'UTM', WGS84: 'WGS84', L93: 'L93' };

/**
 * Barre de coordonnées (white paper §5.1) : `panel()`, padding 8 × 12, mono 12 ;
 * gauche « MGRS » `muted` + valeur `text`, droite altitude `accent`. Toucher = format suivant.
 */
export function CoordStrip({ center, format, onCycle }: { center: LatLng; format: CoordFormat; onCycle: (next: CoordFormat) => void }) {
  const theme = useTheme();
  const altitude = useAltitude(center);
  const next = COORD_FORMATS[(COORD_FORMATS.indexOf(format) + 1) % COORD_FORMATS.length];
  return (
    <Pressable
      onPress={() => onCycle(next)}
      accessibilityRole="button"
      accessibilityHint={`Passer au format ${next}`}
      style={({ pressed }) => [styles.box, { backgroundColor: theme.panel, borderColor: theme.stroke }, pressed && styles.pressed]}>
      <Text numberOfLines={1} style={[mono(12), styles.left]}>
        <Text style={{ color: theme.muted }}>{SHORT[format]} </Text>
        <Text style={{ color: theme.text }}>{formatCoord(center, format)}</Text>
      </Text>
      <Text style={[mono(12), { color: theme.accent }]}>{altitude === null ? '— m' : `${Math.round(altitude)} m`}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    paddingVertical: 8, paddingHorizontal: 12, borderRadius: Radius.card, borderWidth: 1,
  },
  left: { flexShrink: 1 },
  pressed: { opacity: 0.85 },
});
