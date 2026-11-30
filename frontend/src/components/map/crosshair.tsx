import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/** Réticule central (point visé par les coordonnées et « Poser au réticule »). */
export function Crosshair() {
  const theme = useTheme();
  const c = theme.accent;
  return (
    <View pointerEvents="none" style={styles.wrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.ring, { borderColor: c }]} />
      <View style={[styles.v, styles.top, { backgroundColor: c }]} />
      <View style={[styles.v, styles.bottom, { backgroundColor: c }]} />
      <View style={[styles.h, styles.left, { backgroundColor: c }]} />
      <View style={[styles.h, styles.right, { backgroundColor: c }]} />
    </View>
  );
}

const SIZE = 56;
const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: '50%', top: '50%', width: SIZE, height: SIZE, marginLeft: -SIZE / 2, marginTop: -SIZE / 2 },
  ring: { position: 'absolute', left: 14, top: 14, width: 28, height: 28, borderRadius: 14, borderWidth: 2 },
  v: { position: 'absolute', left: 27, width: 2, height: 14, borderRadius: 1 },
  h: { position: 'absolute', top: 27, width: 14, height: 2, borderRadius: 1 },
  top: { top: 0 },
  bottom: { bottom: 0 },
  left: { left: 0 },
  right: { right: 0 },
});
