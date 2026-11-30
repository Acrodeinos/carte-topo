import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { mono } from '@/constants/fonts';
import { useTheme } from '@/hooks/use-theme';
import { formatDistance } from '@/lib/geo/format';
import { thin, type TrackStats } from '@/lib/geo/profile';

const HEIGHT = 90;
const MAX_POINTS = 240;

/** Profil altimétrique d'une trace (altitudes du fichier importé). */
export function ElevationProfile({ stats }: { stats: TrackStats }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const { samples, min, max, distance } = stats;
  if (samples.length < 2 || min === null || max === null) {
    return <Text style={[mono(10.5), { color: theme.muted }]}>Pas d’altitude dans cette trace.</Text>;
  }
  const range = Math.max(max - min, 1);
  const points = thin(samples, MAX_POINTS).map((s) =>
    `${((s.distance / Math.max(distance, 1)) * width).toFixed(1)},${(HEIGHT - 4 - ((s.altitude - min) / range) * (HEIGHT - 8)).toFixed(1)}`);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible accessibilityLabel={`Profil de ${Math.round(min)} à ${Math.round(max)} mètres sur ${formatDistance(distance)}`}>
      <Text style={[mono(10.5), { color: theme.muted }]}>{Math.round(max)} m</Text>
      {width > 0 && (
        <Svg width={width} height={HEIGHT}>
          <Path d={`M0,${HEIGHT} L${points.join(' L')} L${width},${HEIGHT} Z`} fill={theme.accentDeep} />
          <Path d={`M${points.join(' L')}`} fill="none" stroke={theme.accent} strokeWidth={2} strokeLinejoin="round" />
        </Svg>
      )}
      <View style={styles.axis}>
        <Text style={[mono(10.5), { color: theme.muted }]}>{Math.round(min)} m</Text>
        <Text style={[mono(10.5), { color: theme.muted }]}>{formatDistance(distance)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ axis: { flexDirection: 'row', justifyContent: 'space-between' } });
