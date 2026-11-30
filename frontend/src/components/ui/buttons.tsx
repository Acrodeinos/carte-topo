import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { condensed } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** CTA plein (white paper §4) : hauteur 46 (44 en variante), rayon 12, fond `accent`, texte `bg` condensé 16 tracking 1. */
export function PrimaryButton({ title, onPress, height = 46, disabled }: { title: string; onPress: () => void; height?: number; disabled?: boolean }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.primary, { height, backgroundColor: theme.accent, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }]}>
      <Text style={[condensed(16, 'bold', 1), { color: theme.bg }]}>{title.toUpperCase()}</Text>
    </Pressable>
  );
}

/** Bouton secondaire : fond `card`, bordure `stroke`, rayon 12, libellé condensé 13 tracking 0.8. */
export function SecondaryButton({ title, onPress, danger, grow }: { title: string; onPress: () => void; danger?: boolean; grow?: boolean }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => [styles.secondary, grow && styles.grow, { backgroundColor: theme.card, borderColor: danger ? theme.danger : theme.stroke }, pressed && styles.pressed]}>
      <Text style={[condensed(13, 'bold', 0.8), { color: danger ? theme.danger : theme.text }]}>{title.toUpperCase()}</Text>
    </Pressable>
  );
}

/** Bouton de carte 48 × 48 (`MapIconButton`) : `panel()`, icône 22 ; état actif = bordure et icône ambre. */
export function MapIconButton({ label, onPress, active, children }: { label: string; onPress: () => void; active?: boolean; children: ReactNode }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [styles.mapBtn, { backgroundColor: theme.panel, borderColor: active ? theme.accent : theme.stroke }, pressed && styles.pressed]}>
      <View>{children}</View>
    </Pressable>
  );
}

/** Petit bouton de barre (GRID, OUVRIR…) : fond `control` ou `accent`, rayon 10. */
export function TagButton({ title, onPress, filled, label }: { title: string; onPress: () => void; filled?: boolean; label?: string }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label ?? title}
      style={({ pressed }) => [styles.tag, { backgroundColor: filled ? theme.accent : theme.control }, pressed && styles.pressed]}>
      <Text style={[condensed(13, 'bold', 1), { color: filled ? theme.bg : theme.accent }]}>{title.toUpperCase()}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  primary: { borderRadius: Radius.input, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  secondary: { minHeight: 46, paddingHorizontal: 14, borderRadius: Radius.input, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  mapBtn: { width: 48, height: 48, borderRadius: Radius.input, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tag: { minWidth: 44, height: 40, paddingHorizontal: 10, borderRadius: Radius.small, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
});
