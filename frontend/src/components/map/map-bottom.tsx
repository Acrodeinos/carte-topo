import { Pressable, StyleSheet, View } from 'react-native';

import { MarkerEditor } from '@/components/markers/marker-editor';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CoordFormat } from '@/lib/geo/format';
import type { Marker } from '@/state/markers-store';

export interface Draft { m: Omit<Marker, 'updatedAt'>; isNew: boolean }

interface Props {
  notice: string | null;
  marking: boolean;
  draft: Draft | null;
  format: CoordFormat;
  onDismissNotice: () => void;
  onPlaceHere: () => void;
  onLocate: () => void;
  onSave: (m: Omit<Marker, 'updatedAt'>) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

/** Zone basse de la carte : message, « Poser au réticule », fiche repère ou bouton « Ma position » (CTA bas-droite). */
export function MapBottom(p: Props) {
  const theme = useTheme();
  return (
    <View style={styles.col} pointerEvents="box-none">
      {p.notice && (
        <ThemedText onPress={p.onDismissNotice} style={[styles.notice, { backgroundColor: theme.glass }]}>{p.notice}</ThemedText>
      )}
      {p.marking && !p.draft && (
        <Pressable onPress={p.onPlaceHere} accessibilityRole="button" style={[styles.place, { backgroundColor: theme.accent }]}>
          <ThemedText type="smallBold" style={{ color: theme.background }}>Poser au réticule</ThemedText>
        </Pressable>
      )}
      {p.draft ? (
        <View style={styles.stretch}>
          <MarkerEditor key={p.draft.m.id} draft={p.draft.m} isNew={p.draft.isNew} format={p.format}
            onSave={p.onSave}
            onDelete={p.draft.isNew ? undefined : () => p.onDelete(p.draft!.m.id)}
            onClose={p.onClose} />
        </View>
      ) : (
        <Pressable onPress={p.onLocate} accessibilityRole="button" accessibilityLabel="Ma position"
          style={[styles.locate, { backgroundColor: theme.accent }]}>
          <ThemedText style={[styles.glyph, { color: theme.background }]}>◎</ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  col: { gap: Spacing.two, alignItems: 'flex-end' },
  stretch: { alignSelf: 'stretch' },
  notice: { alignSelf: 'stretch', padding: Spacing.three, borderRadius: Radius.card, fontSize: 17, overflow: 'hidden' },
  place: { alignSelf: 'center', minHeight: 48, paddingHorizontal: Spacing.four, borderRadius: Radius.pill, justifyContent: 'center' },
  locate: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: 26, lineHeight: 30 },
});
