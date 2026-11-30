import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useMarkers } from '@/state/markers-context';

/**
 * Bandeau discret d'état de synchronisation (chapitre 05 : état `offline`).
 * Invisible quand tout est à jour ; espace réservé fixe pour éviter les sauts de mise en page.
 */
export function SyncBadge() {
  const theme = useTheme();
  const { status, pending, syncNow } = useMarkers();
  if (status === 'idle' && pending === 0) return null;

  const offline = status === 'offline';
  const text = offline
    ? pending > 0 ? `Hors ligne · ${pending} en attente d'envoi` : 'Hors ligne · repères gardés sur l’appareil'
    : 'Synchronisation des repères…';
  return (
    <Pressable
      onPress={syncNow}
      accessibilityRole="button"
      accessibilityHint="Réessayer la synchronisation"
      style={[styles.badge, { backgroundColor: offline ? theme.dangerSoft : theme.glass, borderColor: theme.glassBorder }]}>
      {!offline && <ActivityIndicator size="small" color={theme.accent} style={styles.spinner} />}
      <ThemedText type="small" style={{ color: offline ? theme.danger : theme.text }}>{text}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.two, alignSelf: 'flex-start',
    minHeight: 36, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, borderWidth: 1,
  },
  spinner: { width: 16, height: 16 },
});
