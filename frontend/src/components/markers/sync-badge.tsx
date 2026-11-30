import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMarkers } from '@/state/markers-context';

/**
 * Bandeau discret d'état de synchronisation (chapitre 05 : état `offline`), style pastille du white paper.
 * Invisible quand tout est à jour.
 */
export function SyncBadge() {
  const theme = useTheme();
  const { status, pending, syncNow } = useMarkers();
  if (status === 'idle' && pending === 0) return null;

  const offline = status === 'offline';
  const text = offline
    ? pending > 0 ? `HORS LIGNE · ${pending} EN ATTENTE D'ENVOI` : 'HORS LIGNE · REPÈRES GARDÉS SUR L’APPAREIL'
    : 'SYNCHRONISATION DES REPÈRES…';
  return (
    <Pressable onPress={syncNow} accessibilityRole="button" accessibilityHint="Réessayer la synchronisation"
      style={[styles.badge, { backgroundColor: theme.panel, borderColor: theme.stroke }]}>
      {!offline && <ActivityIndicator size="small" color={theme.accent} style={styles.spinner} />}
      <Text style={[mono(10.5), { color: theme.accent }]}>{text}</Text>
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
