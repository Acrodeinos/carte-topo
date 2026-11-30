import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Carte de niveau 1 avec micro-label (charte §3–4). */
export function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <View style={styles.section}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.micro}>{title}</ThemedText>
      <GlassSurface style={styles.card}>{children}</GlassSurface>
    </View>
  );
}

/** Contrôle segmenté (une seule valeur sélectionnée), cibles ≥ 48 px. */
export function Segmented<T extends string>({ options, value, label, onChange }: {
  options: T[]; value: T; label: (v: T) => string; onChange: (v: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.seg, { backgroundColor: theme.backgroundElement }]} accessibilityRole="radiogroup">
      {options.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} accessibilityRole="radio" accessibilityState={{ checked: o === value }}
          style={[styles.segItem, o === value && { backgroundColor: theme.accent }]}>
          <ThemedText type="smallBold" numberOfLines={1} style={{ color: o === value ? theme.background : theme.text }}>
            {label(o)}
          </ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

/** Ligne titre + sous-titre + contrôle à droite. */
export function Row({ title, sub, right }: { title: string; sub?: string; right: ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        <ThemedText style={styles.title}>{title}</ThemedText>
        {sub ? <ThemedText type="small" themeColor="textSecondary">{sub}</ThemedText> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  micro: { fontSize: 11, letterSpacing: 1, paddingHorizontal: Spacing.one },
  card: { gap: Spacing.three },
  seg: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: Radius.input },
  segItem: { flex: 1, minHeight: 44, borderRadius: Radius.input - 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 48 },
  grow: { flex: 1 },
  title: { fontSize: 17 },
});
