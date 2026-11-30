import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Marker, MarkerKind } from '@/state/markers-store';

/** Pictogramme lisible sans couleur seule (règle AA) : une lettre par type. */
export const KIND_GLYPH: Record<MarkerKind, string> = { point: '•', rdv: 'R', obs: 'O', danger: '!' };

/** Repère sur la carte : carré du type + légende. Cible tactile ≥ 48 px de haut. */
export function MarkerPin({ marker, onPress }: { marker: Marker; onPress?: () => void }) {
  const theme = useTheme();
  const danger = marker.kind === 'danger';
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={`Repère ${marker.legend}`}
      style={styles.row}>
      <View style={[styles.square, { backgroundColor: theme.glass, borderColor: danger ? theme.danger : theme.accent }]}>
        <Text style={[styles.glyph, { color: danger ? theme.danger : theme.accent }]}>{KIND_GLYPH[marker.kind]}</Text>
      </View>
      <Text numberOfLines={1} style={[styles.label, { backgroundColor: theme.glass, color: theme.text }]}>
        {marker.legend}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48 },
  square: {
    width: 26, height: 26, borderRadius: 8, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  glyph: { fontSize: 14, fontWeight: '800' },
  label: {
    maxWidth: 180, paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.input,
    fontSize: 14, fontWeight: '600', overflow: 'hidden',
  },
});
