import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { ConflictList } from '@/components/markers/conflict-list';
import { MarkerList } from '@/components/markers/marker-list';
import { TransferPanel } from '@/components/markers/transfer-panel';
import { ScreenFrame } from '@/components/settings/screen-frame';
import { Row, Section } from '@/components/settings/section';
import { TrackList } from '@/components/tracks/track-list';
import { TagButton } from '@/components/ui/buttons';
import { TopoToggle } from '@/components/ui/controls';
import { body, condensed } from '@/constants/fonts';
import { useTheme } from '@/hooks/use-theme';
import { trackView } from '@/lib/geo/profile';
import { ATTRIBUTION } from '@/lib/ign-layers';
import { useFocus } from '@/state/focus-context';
import { useMarkers } from '@/state/markers-context';
import { useSettings } from '@/state/settings-context';
import { useTracks } from '@/state/tracks-context';

const STATUS_TEXT = { idle: 'à jour', syncing: 'synchronisation en cours…', offline: 'hors ligne' } as const;

/** Onglet Réglages : repères sauvegardés, affichage, synchronisation, état du système, sources. */
export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { settings, update } = useSettings();
  const { markers, pending, conflicts, errors, status, syncNow } = useMarkers();
  const syncDetail = conflicts.length > 0 ? `${conflicts.length} conflit(s) à résoudre ci-dessous`
    : errors > 0 ? `${errors} envoi(s) refusé(s) par le serveur : « Sync » pour réessayer`
      : pending > 0 ? `${pending} modification(s) en attente d'envoi` : 'repères enregistrés sur l’appareil et le serveur';
  const { focusOn } = useFocus();
  const { tracks } = useTracks();

  return (
    <ScreenFrame kicker="Paramètres" title="Réglages">
      <Section title={`Repères sauvegardés · ${markers.length}`}>
        <MarkerList markers={markers} format={settings.coordFormat} onOpen={(m) => {
          focusOn({ center: m, zoom: 17 });
          router.navigate('/');
        }} />
      </Section>
      <Section title={`Traces · ${tracks.length}`}>
        <TrackList onShow={(t) => {
          update({ showTracks: true });
          focusOn(trackView(t));
          router.navigate('/');
        }} />
      </Section>
      <Section title="Importer · exporter">
        <TransferPanel />
      </Section>
      <Section title="Carte">
        <Row title="Afficher les repères" sub={`${markers.length} repère(s)`} right={
          <TopoToggle value={settings.showMarkers} onChange={(showMarkers) => update({ showMarkers })} label="Afficher les repères" />
        } />
      </Section>
      <Section title="Synchronisation">
        <Row title={`Serveur : ${STATUS_TEXT[status]}`}
          sub={syncDetail}
          right={<TagButton title="Sync" label="Synchroniser maintenant" onPress={syncNow} />} />
        <ConflictList />
        <Pressable onPress={() => router.push('/offline')} accessibilityRole="link" style={styles.link}>
          <Text style={[condensed(13, 'bold', 0.8), { color: theme.accent }]}>CARTES HORS LIGNE ›</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/status')} accessibilityRole="link" style={styles.link}>
          <Text style={[condensed(13, 'bold', 0.8), { color: theme.accent }]}>ÉTAT DU SYSTÈME (API, BASE, REDIS) ›</Text>
        </Pressable>
      </Section>
      <Section title="Sources">
        <Text style={[body(14), styles.body, { color: theme.textSoft }]}>
          {ATTRIBUTION} : Plan IGN v2, orthophotos, relief LiDAR HD, Parcellaire Express, courbes de niveau et géocodage — données ouvertes (Licence Ouverte Etalab 2.0).
        </Text>
      </Section>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: 44, justifyContent: 'center' },
  body: { lineHeight: 21 },
});
