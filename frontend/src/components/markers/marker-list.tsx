import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { KIND_GLYPH } from '@/components/map/marker-pin';
import { body, condensed, mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatCoord, type CoordFormat } from '@/lib/geo/format';
import { useMarkers } from '@/state/markers-context';
import { KIND_LABELS, type Marker } from '@/state/markers-store';
import type { SyncState } from '@/state/outbox';

const STATE_TAGS: Record<SyncState, string> = { synced: '', pending: 'EN ATTENTE · ', conflict: 'CONFLIT · ', error: 'REFUSÉ · ' };

interface Props { markers: Marker[]; format: CoordFormat; onOpen: (m: Marker) => void }

/**
 * Repères sauvegardés, par titre ; toucher = aller au repère sur la carte. Filtre au-delà de 8 repères.
 * Lignes min-h 52 séparées par 1 `control` ; carré de type comme sur la carte (white paper §5.5).
 */
export function MarkerList({ markers, format, onOpen }: Props) {
  const theme = useTheme();
  const { stateOf } = useMarkers();
  const [q, setQ] = useState('');
  const items = useMemo(() => {
    const f = q.trim().toLowerCase();
    return f ? markers.filter((m) => m.legend.toLowerCase().includes(f)) : markers;
  }, [markers, q]);

  if (markers.length === 0) {
    return (
      <Text style={[body(15), { color: theme.textSoft }]}>
        Aucun repère. Sur la carte, touchez le pin puis la carte pour en poser un.
      </Text>
    );
  }
  return (
    <View>
      {markers.length > 8 && (
        <TextInput value={q} onChangeText={(t) => setQ(t.slice(0, 120))} placeholder="Filtrer par légende"
          placeholderTextColor={theme.muted} accessibilityLabel="Filtrer les repères"
          style={[body(15), styles.input, { color: theme.text, borderColor: theme.stroke, backgroundColor: theme.bg }]} />
      )}
      {items.map((m, i) => {
        const color = m.kind === 'danger' ? theme.danger : theme.accent;
        return (
          <Pressable key={m.id} onPress={() => onOpen(m)} accessibilityRole="button" accessibilityHint="Afficher ce repère sur la carte"
            style={({ pressed }) => [styles.item, i > 0 && { borderTopColor: theme.control, borderTopWidth: 1 }, pressed && styles.pressed]}>
            <View style={[styles.square, { borderColor: color, backgroundColor: theme.bg }]}>
              <Text style={[condensed(13), { color }]}>{KIND_GLYPH[m.kind]}</Text>
            </View>
            <View style={styles.grow}>
              <Text numberOfLines={2} style={[body(15, 'semibold'), { color: theme.text }]}>{m.legend}</Text>
              <Text numberOfLines={1} style={[mono(10.5), { color: theme.muted }]}>
                {STATE_TAGS[stateOf(m.id)]}{KIND_LABELS[m.kind].toUpperCase()} · {formatCoord(m, format)}
              </Text>
            </View>
            <Text style={[body(20), { color: theme.muted }]}>›</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  input: { height: 44, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: 12, marginBottom: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6 },
  square: { width: 22, height: 22, borderRadius: 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  pressed: { opacity: 0.75 },
});
