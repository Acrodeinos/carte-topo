import { Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';

import { mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Interrupteur 52 × 32 (`TopoToggle`) : piste on `accent` / off `stroke`, bouton 26 à 3 du bord, on `bg` / off `muted`. */
export function TopoToggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const theme = useTheme();
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityLabel={label}
      accessibilityState={{ checked: value }} aria-checked={value} hitSlop={6}
      style={[styles.track, { backgroundColor: value ? theme.accent : theme.stroke }]}>
      <View style={[styles.knob, { left: value ? 23 : 3, backgroundColor: value ? theme.bg : theme.muted }]} />
    </Pressable>
  );
}

/**
 * Contrôle segmenté : conteneur `card` rayon 10 padding 4 gap 4 ; segment rayon 8 ;
 * sélection fond `accent` texte `bg`, sinon transparent `textSoft`.
 */
export function SegmentedBar<T extends string>({ options, value, label, onChange, font = mono(11.5), height = 34, onMap }: {
  options: readonly T[]; value: T; label: (v: T) => string; onChange: (v: T) => void;
  font?: TextStyle; height?: number; onMap?: boolean;
}) {
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={[styles.seg, onMap
      ? { backgroundColor: theme.panel, borderColor: theme.stroke, borderWidth: 1, borderRadius: Radius.input }
      : { backgroundColor: theme.card }]}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable key={o} onPress={() => onChange(o)} accessibilityRole="radio" accessibilityState={{ checked: on }}
            style={[styles.segItem, { height, backgroundColor: on ? theme.accent : 'transparent' }]}>
            <Text numberOfLines={1} style={[font, { color: on ? theme.bg : theme.textSoft }]}>{label(o)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Puce à contour (`OutlineChip`) h 32 rayon 8 : on = fond `accentDeep`, bord + texte `accent`. */
export function OutlineChip({ title, selected, onPress, height = 32, font = mono(12) }: {
  title: string; selected: boolean; onPress: () => void; height?: number; font?: TextStyle;
}) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }}
      style={[styles.chip, { height, backgroundColor: selected ? theme.accentDeep : theme.card, borderColor: selected ? theme.accent : theme.stroke }]}>
      <Text numberOfLines={1} style={[font, { color: selected ? theme.accent : theme.textSoft }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 52, height: 32, borderRadius: 16 },
  knob: { position: 'absolute', top: 3, width: 26, height: 26, borderRadius: 13 },
  seg: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: Radius.small },
  segItem: { flex: 1, borderRadius: Radius.chip, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  chip: { flexGrow: 1, flexBasis: 0, paddingHorizontal: 8, borderRadius: Radius.chip, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
