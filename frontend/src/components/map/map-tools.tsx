import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface ToolProps { label: string; glyph: string; active?: boolean; rotate?: number; onPress: () => void }

/** Bouton d'outil carré 52 px (Fitts ≥ 48), icône + libellé accessible. */
function Tool({ label, glyph, active, rotate = 0, onPress }: ToolProps) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [
        styles.tool,
        { backgroundColor: active ? theme.accent : theme.glass, borderColor: active ? theme.accent : theme.glassBorder },
        pressed && styles.pressed,
      ]}>
      <ThemedText style={[styles.glyph, { color: active ? theme.background : theme.text, transform: [{ rotate: `${rotate}deg` }] }]}>
        {glyph}
      </ThemedText>
    </Pressable>
  );
}

interface Props {
  marking: boolean;
  heading: number;
  onToggleMark: () => void;
  onNorth: () => void;
  onFrance: () => void;
}

/** Colonne d'outils à droite : pin (marquer), nord, vue France entière. */
export function MapTools({ marking, heading, onToggleMark, onNorth, onFrance }: Props) {
  return (
    <View style={styles.col}>
      <Tool label={marking ? 'Quitter le mode marquer' : 'Marquer un point'} glyph="📍" active={marking} onPress={onToggleMark} />
      <Tool label="Orienter vers le nord" glyph="⬆" rotate={-heading} onPress={onNorth} />
      <Tool label="Voir la France entière" glyph="⛶" onPress={onFrance} />
    </View>
  );
}

const styles = StyleSheet.create({
  col: { gap: Spacing.two },
  tool: { width: 52, height: 52, borderRadius: Radius.input, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: 22, lineHeight: 26 },
  pressed: { opacity: 0.78 },
});
