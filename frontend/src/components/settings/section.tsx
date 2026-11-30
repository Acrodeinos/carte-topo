import type { PropsWithChildren, ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SegmentedBar } from '@/components/ui/controls';
import { SectionLabel } from '@/components/ui/labels';
import { body, mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Bloc de réglages : `SectionLabel` (mono 11 MAJUSCULES) + carte `card`, bordure `stroke`, rayon 12, padding 12. */
export function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <SectionLabel text={title} />
      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.stroke }]}>{children}</View>
    </View>
  );
}

/** Contrôle segmenté du white paper (alias historique de l'écran Calques). */
export function Segmented<T extends string>(props: {
  options: T[]; value: T; label: (v: T) => string; onChange: (v: T) => void;
}) {
  return <SegmentedBar {...props} />;
}

/** Ligne : nom Barlow 15/500 + sous-titre mono 10.5 `muted` + contrôle à droite ; min-h 46. */
export function Row({ title, sub, right }: { title: string; sub?: string; right: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        <Text style={[body(15, 'medium'), { color: theme.text }]}>{title}</Text>
        {sub ? <Text style={[mono(10.5), { color: theme.muted }]}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Note d'aide sous un contrôle : mono 10.5 `muted`. */
export function Note({ text }: { text: string }) {
  const theme = useTheme();
  return <Text style={[mono(10.5), { color: theme.muted }]}>{text}</Text>;
}

const styles = StyleSheet.create({
  section: { gap: 6 },
  card: { padding: 12, gap: 10, borderRadius: Radius.card, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46 },
  grow: { flex: 1 },
});
