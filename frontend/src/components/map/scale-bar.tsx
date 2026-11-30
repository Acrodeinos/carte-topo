import { StyleSheet, Text, View } from 'react-native';

import { mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDistance, formatScale, scaleDenominator } from '@/lib/geo/format';

/**
 * Échelle (white paper §5.1 : L 12, B 116) : `panel(radius: 10)`, padding 8 × 10.
 * Barre bicolore ≈ 125 pt (moitié pleine `text`, moitié `bg` bordée), graduations mono 10, échelle mono 11 ambre.
 */
export function ScaleBar({ metersPerPoint }: { metersPerPoint: number }) {
  const theme = useTheme();
  const target = 125 * metersPerPoint;
  const mag = 10 ** Math.floor(Math.log10(Math.max(target, 1)));
  const nice = [1, 2, 5, 10].map((k) => k * mag).filter((v) => v <= target).pop() ?? mag;
  const width = Math.max(40, nice / metersPerPoint);
  const half = width / 2;

  return (
    <View style={[styles.box, { backgroundColor: theme.panel, borderColor: theme.stroke }]}
      accessibilityLabel={`Échelle ${formatScale(scaleDenominator(metersPerPoint))}`}>
      <View style={[styles.bar, { width }]}>
        <View style={[styles.seg, { width: half, backgroundColor: theme.text }]} />
        <View style={[styles.seg, { width: half, backgroundColor: theme.bg, borderColor: theme.text, borderWidth: 1 }]} />
      </View>
      <View style={[styles.ticks, { width }]}>
        <Text style={[mono(10), { color: theme.textSoft }]}>0</Text>
        <Text style={[mono(10), { color: theme.textSoft }]}>{formatDistance(nice / 2).replace(' m', '')}</Text>
        <Text style={[mono(10), { color: theme.textSoft }]}>{formatDistance(nice)}</Text>
      </View>
      <Text style={[mono(11), { color: theme.accent }]}>{formatScale(scaleDenominator(metersPerPoint))}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 10, gap: 4, borderRadius: Radius.small, borderWidth: 1 },
  bar: { flexDirection: 'row', height: 6 },
  seg: { height: 6 },
  ticks: { flexDirection: 'row', justifyContent: 'space-between' },
});
