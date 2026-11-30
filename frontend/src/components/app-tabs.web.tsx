import { Tabs, TabList, TabTrigger, TabSlot, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { condensed } from '@/constants/fonts';
import { Layout } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Barre d'onglets (white paper §3.1) : hauteur 92 en bas, fond `bg`, bordure haute `stroke`,
 * padding 8/4/30, icône 22 + libellé condensé 11.5 ; actif `accent`, inactif `muted`, sans pastille.
 * Ordre choisi par l'utilisateur : Carte · Calques · Réglages (Réglages tout à droite).
 */
export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <BottomBar>
          <TabTrigger name="home" href="/" asChild><TabButton icon="map">CARTE</TabButton></TabTrigger>
          <TabTrigger name="layers" href="/layers" asChild><TabButton icon="layers">CALQUES</TabButton></TabTrigger>
          <TabTrigger name="settings" href="/settings" asChild><TabButton icon="settings">RÉGLAGES</TabButton></TabTrigger>
        </BottomBar>
      </TabList>
    </Tabs>
  );
}

function TabButton({ children, isFocused, icon, ...props }: TabTriggerSlotProps & { icon: IconName }) {
  const theme = useTheme();
  const color = isFocused ? theme.accent : theme.muted;
  return (
    <Pressable {...props} accessibilityRole="tab" accessibilityState={{ selected: !!isFocused }} style={styles.tab}>
      <Icon name={icon} size={22} strokeWidth={1.8} color={color} />
      <Text style={[condensed(11.5, 'semibold', 0.6), { color }]}>{children}</Text>
    </Pressable>
  );
}

function BottomBar(props: TabListProps) {
  const theme = useTheme();
  return <View {...props} style={[styles.bar, { backgroundColor: theme.bg, borderTopColor: theme.stroke }]} />;
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: Layout.tabBar,
    paddingTop: 8, paddingHorizontal: 4, paddingBottom: 30, borderTopWidth: 1,
    flexDirection: 'row', gap: 2,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
});
