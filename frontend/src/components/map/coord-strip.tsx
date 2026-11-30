import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { COORD_FORMATS, formatCoord, formatScale, scaleDenominator, type CoordFormat } from '@/lib/geo/format';
import type { LatLng } from '@/lib/geo/utm';

interface Props {
  center: LatLng;
  format: CoordFormat;
  metersPerPoint: number;
  onCycle: (next: CoordFormat) => void;
}

/** Coordonnées du réticule (toucher = format suivant) + échelle. Micro-labels de réassurance (charte §4). */
export function CoordStrip({ center, format, metersPerPoint, onCycle }: Props) {
  const theme = useTheme();
  const next = COORD_FORMATS[(COORD_FORMATS.indexOf(format) + 1) % COORD_FORMATS.length];
  return (
    <Pressable
      onPress={() => onCycle(next)}
      accessibilityRole="button"
      accessibilityHint={`Passer au format ${next}`}
      style={({ pressed }) => [styles.box, { backgroundColor: theme.glass, borderColor: theme.glassBorder }, pressed && styles.pressed]}>
      <View style={styles.col}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.micro}>{format === 'L93' ? 'LAMBERT 93' : format}</ThemedText>
        <ThemedText numberOfLines={1} style={styles.value}>{formatCoord(center, format)}</ThemedText>
      </View>
      <View style={styles.right}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.micro}>ÉCHELLE</ThemedText>
        <ThemedText style={[styles.value, { color: theme.accent }]}>{formatScale(scaleDenominator(metersPerPoint))}</ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 56,
    paddingHorizontal: Spacing.three, paddingVertical: Spacing.one, borderRadius: Radius.card, borderWidth: 1,
  },
  col: { flex: 1 },
  right: { alignItems: 'flex-end' },
  micro: { fontSize: 11, lineHeight: 14, letterSpacing: 0.8 },
  value: { fontFamily: Fonts?.mono, fontSize: 16, fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.78 },
});
