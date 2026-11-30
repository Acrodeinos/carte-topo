import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type GlassSurfaceProps = PropsWithChildren<{
  style?: ViewStyle;
}>;

/**
 * Panneau flottant du white paper (`panel()`) : olive #181B14 à 94 %, bordure 1 `stroke`, rayon 12.
 * Nom conservé pour compatibilité avec les écrans realstack existants.
 */
export function GlassSurface({ children, style }: GlassSurfaceProps) {
  const theme = useTheme();
  return (
    <View style={[styles.surface, { backgroundColor: theme.panel, borderColor: theme.stroke }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    borderRadius: Radius.card,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
  },
});
