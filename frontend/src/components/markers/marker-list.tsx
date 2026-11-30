import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatCoord, type CoordFormat } from '@/lib/geo/format';
import { KIND_LABELS, type Marker } from '@/state/markers-store';
import { KIND_GLYPH } from '@/components/map/marker-pin';

interface Props { markers: Marker[]; format: CoordFormat; onOpen: (m: Marker) => void }

/** Repères sauvegardés, par titre (légende) ; toucher = aller au repère sur la carte. Filtre au-delà de 8 repères. */
export function MarkerList({ markers, format, onOpen }: Props) {
  const theme = useTheme();
  const [q, setQ] = useState('');
  const items = useMemo(() => {
    const f = q.trim().toLowerCase();
    return f ? markers.filter((m) => m.legend.toLowerCase().includes(f)) : markers;
  }, [markers, q]);

  if (markers.length === 0) {
    return <ThemedText themeColor="textSecondary" style={styles.empty}>Aucun repère. Sur la carte, touchez le pin 📍 puis la carte pour en poser un.</ThemedText>;
  }
  return (
    <View style={styles.col}>
      {markers.length > 8 && (
        <TextInput value={q} onChangeText={(t) => setQ(t.slice(0, 120))} placeholder="Filtrer par légende"
          placeholderTextColor={theme.textSecondary} accessibilityLabel="Filtrer les repères"
          style={[styles.input, { color: theme.text, borderColor: theme.glassBorder, backgroundColor: theme.backgroundElement }]} />
      )}
      {items.map((m) => (
        <Pressable key={m.id} onPress={() => onOpen(m)} accessibilityRole="button" accessibilityHint="Afficher ce repère sur la carte"
          style={({ pressed }) => [styles.item, { backgroundColor: theme.backgroundElement }, pressed && styles.pressed]}>
          <View style={[styles.glyph, { borderColor: m.kind === 'danger' ? theme.danger : theme.accent }]}>
            <ThemedText type="smallBold" style={{ color: m.kind === 'danger' ? theme.danger : theme.accent }}>{KIND_GLYPH[m.kind]}</ThemedText>
          </View>
          <View style={styles.grow}>
            <ThemedText numberOfLines={2} style={styles.title}>{m.legend}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {KIND_LABELS[m.kind]} · {formatCoord(m, format)}
            </ThemedText>
          </View>
          <ThemedText themeColor="textSecondary" style={styles.chevron}>›</ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  col: { gap: Spacing.two },
  empty: { fontSize: 17, lineHeight: 25 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, fontSize: 17 },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 60, padding: Spacing.two, borderRadius: Radius.input },
  glyph: { width: 32, height: 32, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  title: { fontSize: 17, fontWeight: '600' },
  chevron: { fontSize: 24 },
  pressed: { opacity: 0.75 },
});
