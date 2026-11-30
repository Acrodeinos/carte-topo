import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

const BRANCHES = 'M28 2v14M28 40v14M2 28h14M40 28h14';

/**
 * Réticule central (white paper §4) : 56 × 56, cercle r 14 + 4 branches (2→16, 40→54),
 * halo sombre 4 pt puis trait ambre 2, point central r 1.8. Non interactif, masqué à VoiceOver.
 */
export function Crosshair() {
  const theme = useTheme();
  return (
    <View pointerEvents="none" style={styles.wrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={56} height={56} viewBox="0 0 56 56">
        <Circle cx={28} cy={28} r={14} stroke={theme.halo} strokeWidth={4} fill="none" />
        <Path d={BRANCHES} stroke={theme.halo} strokeWidth={4} strokeLinecap="round" />
        <Circle cx={28} cy={28} r={14} stroke={theme.accent} strokeWidth={2} fill="none" />
        <Path d={BRANCHES} stroke={theme.accent} strokeWidth={2} strokeLinecap="round" />
        <Circle cx={28} cy={28} r={1.8} fill={theme.accent} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: '50%', top: '50%', width: 56, height: 56, marginLeft: -28, marginTop: -28 },
});
