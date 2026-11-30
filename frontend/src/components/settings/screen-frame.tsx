import type { PropsWithChildren } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { condensed, mono } from '@/constants/fonts';
import { BottomTabInset, Layout, MaxContentWidth } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Gabarit des écrans sans carte (white paper §5.2) : fond `bg` uni, contenu à y 58,
 * surtitre mono 11 tracking 1 `muted` + titre condensé 34, marges 16, blocs espacés de 14.
 */
export function ScreenFrame({ kicker, title, children }: PropsWithChildren<{ kicker: string; title: string }>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const top = Platform.OS === 'web' ? Layout.top : Math.max(insets.top, 20);
  const bottom = (Platform.OS === 'web' ? Layout.tabBar : insets.bottom + BottomTabInset) + 24;
  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={[styles.container, { paddingTop: top, paddingBottom: bottom }]}>
      <View style={styles.inner}>
        <View style={styles.head}>
          <Text style={[mono(11, 'regular', 1), { color: theme.muted }]}>{kicker.toUpperCase()}</Text>
          <Text accessibilityRole="header" style={[condensed(34, 'bold', 0.5), styles.title, { color: theme.text }]}>{title}</Text>
        </View>
        {children}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingHorizontal: 16 },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: 14 },
  head: { gap: 2 },
  title: { lineHeight: 36 },
});
