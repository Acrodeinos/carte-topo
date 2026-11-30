import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMarkers } from '@/state/markers-context';

/**
 * Bandeau discret d'état de synchronisation : opérations en attente, conflits, refus.
 * Toucher force l'envoi (ou ouvre l'arbitrage des conflits). Invisible quand tout est à jour.
 */
export function SyncBadge() {
  const theme = useTheme();
  const router = useRouter();
  const { status, pending, conflicts, errors, syncNow } = useMarkers();
  const conflict = conflicts.length;
  if (status === 'idle' && pending === 0 && conflict === 0 && errors === 0) return null;

  const waiting = `${pending} EN ATTENTE D'ENVOI`;
  const text = conflict > 0 ? `${conflict} CONFLIT(S) · TOUCHER POUR CHOISIR`
    : status === 'offline' ? (pending > 0 ? `HORS LIGNE · ${waiting}` : 'HORS LIGNE · REPÈRES GARDÉS SUR L’APPAREIL')
      : status === 'syncing' ? 'SYNCHRONISATION DES REPÈRES…'
        : errors > 0 ? `${errors} ENVOI(S) REFUSÉ(S) · TOUCHER POUR RÉESSAYER`
          : `${waiting} · TOUCHER POUR ENVOYER`;
  const color = conflict > 0 || errors > 0 ? theme.danger : theme.accent;
  return (
    <Pressable onPress={conflict > 0 ? () => router.navigate('/settings') : syncNow} accessibilityRole="button"
      accessibilityHint={conflict > 0 ? 'Ouvrir les réglages pour résoudre les conflits' : 'Synchroniser maintenant'}
      style={[styles.badge, { backgroundColor: theme.panel, borderColor: theme.stroke }]}>
      {status === 'syncing' && <ActivityIndicator size="small" color={theme.accent} style={styles.spinner} />}
      <Text style={[mono(10.5), { color }]}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start',
    minHeight: 30, paddingHorizontal: 10, borderRadius: Radius.chip, borderWidth: 1,
  },
  spinner: { width: 14, height: 14 },
});
