import { useRouter } from 'expo-router';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MarkerList } from '@/components/markers/marker-list';
import { Row, Section } from '@/components/settings/section';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ATTRIBUTION } from '@/lib/ign-layers';
import { useFocus } from '@/state/focus-context';
import { useMarkers } from '@/state/markers-context';
import { useSettings } from '@/state/settings-context';

const STATUS_TEXT = { idle: 'à jour', syncing: 'synchronisation en cours…', offline: 'hors ligne' } as const;

/** Onglet Réglages : repères sauvegardés, affichage, synchronisation, état du système, sources. */
export default function SettingsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { settings, update } = useSettings();
  const { markers, pending, status, syncNow } = useMarkers();
  const { focusOn } = useFocus();

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={[styles.container, {
      paddingTop: Platform.OS === 'web' ? 88 : insets.top + Spacing.three,
      paddingBottom: insets.bottom + BottomTabInset + Spacing.four,
    }]}>
      <View style={styles.inner}>
        <ThemedText type="subtitle" style={styles.heading}>Réglages</ThemedText>
        <Section title={`REPÈRES SAUVEGARDÉS · ${markers.length}`}>
          <MarkerList markers={markers} format={settings.coordFormat} onOpen={(m) => {
            focusOn({ center: m, zoom: 17 });
            router.navigate('/');
          }} />
        </Section>
        <Section title="CARTE">
          <Row title="Afficher les repères" sub={`${markers.length} repère(s)`} right={
            <Switch value={settings.showMarkers} onValueChange={(showMarkers) => update({ showMarkers })}
              accessibilityLabel="Afficher les repères" trackColor={{ true: theme.accent, false: theme.backgroundSelected }} />
          } />
        </Section>
        <Section title="SYNCHRONISATION">
          <Row title={`Serveur : ${STATUS_TEXT[status]}`}
            sub={pending > 0 ? `${pending} modification(s) en attente d'envoi` : 'Repères enregistrés sur l’appareil et sur le serveur'}
            right={
              <Pressable onPress={syncNow} accessibilityRole="button" style={[styles.btn, { backgroundColor: theme.backgroundSelected }]}>
                <ThemedText type="smallBold">Synchroniser</ThemedText>
              </Pressable>
            } />
          <Pressable onPress={() => router.navigate('/status')} accessibilityRole="link" style={styles.link}>
            <ThemedText type="smallBold" style={{ color: theme.accent }}>État du système (API, base, Redis) ›</ThemedText>
          </Pressable>
        </Section>
        <Section title="SOURCES">
          <ThemedText style={styles.body}>
            {ATTRIBUTION} : Plan IGN v2, orthophotos, relief LiDAR HD, Parcellaire Express, courbes de niveau et géocodage — données ouvertes (Licence Ouverte Etalab 2.0).
          </ThemedText>
        </Section>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingHorizontal: Spacing.three },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.four },
  heading: { fontSize: 30, lineHeight: 38 },
  btn: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.input, justifyContent: 'center' },
  link: { minHeight: 48, justifyContent: 'center' },
  body: { fontSize: 17, lineHeight: 25 },
});
