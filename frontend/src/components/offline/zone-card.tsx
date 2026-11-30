import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SecondaryButton } from '@/components/ui/buttons';
import { body, mono } from '@/constants/fonts';
import { useTheme } from '@/hooks/use-theme';
import { formatBytes } from '@/lib/offline/tile-calculator';
import type { Zone } from '@/lib/offline/zones';
import { useOffline } from '@/state/offline-context';

const STATUS: Record<Zone['status'], string> = {
  downloading: 'TÉLÉCHARGEMENT', paused: 'EN PAUSE', complete: 'COMPLÈTE', quota: 'ESPACE PLEIN', interrupted: 'INTERROMPUE',
};

/** Zone téléchargée : progression, pause / reprise, suppression confirmée. */
export function ZoneCard({ zone, onShow }: { zone: Zone; onShow: () => void }) {
  const theme = useTheme();
  const { pause, resume, remove } = useOffline();
  const [confirm, setConfirm] = useState(false);
  const ratio = zone.total ? Math.min(zone.done / zone.total, 1) : 0;
  const alert = zone.status === 'interrupted' || zone.status === 'quota';
  return (
    <View style={[styles.card, { borderTopColor: theme.control }]}>
      <Text style={[body(15, 'semibold'), { color: theme.text }]}>{zone.name}</Text>
      <Text style={[mono(10.5), { color: alert ? theme.danger : theme.muted }]}>
        {STATUS[zone.status]} · {zone.done}/{zone.total} tuiles · {formatBytes(zone.bytes)} · zoom {zone.minZoom}–{zone.maxZoom}
        {zone.failed > 0 ? ` · ${zone.failed} échec(s)` : ''}
      </Text>
      <View style={[styles.track, { backgroundColor: theme.stroke }]} accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}>
        <View style={[styles.fill, { backgroundColor: theme.accent, width: `${ratio * 100}%` }]} />
      </View>
      <View style={styles.row}>
        {zone.status === 'downloading' && <SecondaryButton title="Pause" onPress={() => pause(zone.id)} grow />}
        {zone.status !== 'downloading' && zone.status !== 'complete'
          && <SecondaryButton title="Reprendre" onPress={() => resume(zone.id)} grow />}
        <SecondaryButton title="Voir" onPress={onShow} grow />
        <SecondaryButton title={confirm ? 'Confirmer' : 'Supprimer…'} danger={confirm} grow
          onPress={() => (confirm ? void remove(zone.id) : setConfirm(true))} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 6, paddingTop: 8, borderTopWidth: 1 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6 },
  row: { flexDirection: 'row', gap: 6 },
});
