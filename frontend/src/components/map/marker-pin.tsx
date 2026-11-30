import { Pressable, StyleSheet, Text, View } from 'react-native';

import { condensed } from '@/constants/fonts';
import { useTheme } from '@/hooks/use-theme';
import type { Marker, MarkerKind } from '@/state/markers-store';

/** Pictogramme lisible sans couleur seule (règle AA) : une lettre par type. */
export const KIND_GLYPH: Record<MarkerKind, string> = { point: '•', rdv: 'R', obs: 'O', danger: '!' };

/**
 * Repère sur la carte (white paper §5.5) : carré 22 rayon 4 fond `bg` bord 2 `accent`,
 * étiquette à droite fond `bg` 0.9 rayon 4, padding 2 × 6, condensé 12 tracking 0.4.
 */
export function MarkerPin({ marker, onPress }: { marker: Marker; onPress?: () => void }) {
  const theme = useTheme();
  const color = marker.kind === 'danger' ? theme.danger : theme.accent;
  return (
    <Pressable onPress={onPress} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Repère ${marker.legend}`} style={styles.row}>
      <View style={[styles.square, { backgroundColor: theme.bg, borderColor: color }]}>
        <Text style={[condensed(13), { color }]}>{KIND_GLYPH[marker.kind]}</Text>
      </View>
      <Text numberOfLines={1} style={[condensed(12, 'semibold', 0.4), styles.label, { color: theme.text }]}>
        {marker.legend}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  square: { width: 22, height: 22, borderRadius: 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  label: {
    maxWidth: 180, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden',
    backgroundColor: 'rgba(24, 27, 20, 0.9)',
  },
});
