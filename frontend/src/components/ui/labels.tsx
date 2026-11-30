import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { condensed, mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Libellé de section : IBM Plex Mono 11, interlettrage 1, `muted`, toujours en MAJUSCULES (white paper §4). */
export function SectionLabel({ text, style }: { text: string; style?: ViewStyle }) {
  const theme = useTheme();
  return (
    <View style={style}>
      <Text style={[mono(11, 'regular', 1), { color: theme.muted }]}>{text.toUpperCase()}</Text>
    </View>
  );
}

/** Pastille d'information : mono 11, padding 4 × 8, rayon 6, fond `control`. */
export function InfoPill({ text, accent }: { text: string; accent?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: theme.control }]}>
      <Text style={[mono(11), { color: accent ? theme.accent : theme.text }]}>{text}</Text>
    </View>
  );
}

/** Poignée de feuille : 40 × 5, rayon 3, `handle`. */
export function SheetHandle() {
  const theme = useTheme();
  return <View style={[styles.handle, { backgroundColor: theme.handle }]} accessibilityElementsHidden />;
}

/** Cellule de statistique : libellé condensé 11 `muted` + valeur mono 13 (accent possible). */
export function StatCell({ title, value, accent }: { title: string; value: string; accent?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: theme.card }]}>
      <Text style={[condensed(11, 'semibold'), { color: theme.muted }]}>{title}</Text>
      <Text numberOfLines={1} style={[mono(13), { color: accent ? theme.accent : theme.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: 8, borderRadius: Radius.pill6 },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3 },
  stat: { flex: 1, paddingVertical: 6, paddingHorizontal: 8, borderRadius: Radius.chip },
});
