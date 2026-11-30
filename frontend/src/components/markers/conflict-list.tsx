import { StyleSheet, Text, View } from 'react-native';

import { SecondaryButton } from '@/components/ui/buttons';
import { body, mono } from '@/constants/fonts';
import { useTheme } from '@/hooks/use-theme';
import { useMarkers } from '@/state/markers-context';
import { KIND_LABELS, type Marker, type ServerMarker } from '@/state/markers-store';

const describe = (m: Marker | ServerMarker) =>
  `« ${m.legend} » · ${KIND_LABELS[m.kind]} · ${new Date(m.updatedAt).toLocaleString('fr-FR')}`;

/** Arbitrage des conflits : les deux versions côte à côte, aucune n'est écrasée sans choix. */
export function ConflictList() {
  const theme = useTheme();
  const { conflicts, resolve } = useMarkers();
  if (conflicts.length === 0) return null;
  return (
    <View style={styles.list}>
      {conflicts.map(({ op, local }) => (
        <View key={op.id} style={[styles.item, { borderTopColor: theme.control }]}>
          <Text style={[body(15, 'semibold'), { color: theme.danger }]}>Modifié aussi sur un autre appareil</Text>
          <Text style={[mono(10.5), { color: theme.text }]}>
            Cet appareil : {op.type === 'delete' || !local ? 'repère supprimé' : describe(local)}
          </Text>
          <Text style={[mono(10.5), { color: theme.textSoft }]}>
            Serveur : {!op.server || op.server.deletedAt ? 'repère supprimé' : describe(op.server)}
          </Text>
          <View style={styles.row}>
            <SecondaryButton title="Garder la mienne" onPress={() => resolve(op.id, 'local')} grow />
            <SecondaryButton title="Prendre le serveur" onPress={() => resolve(op.id, 'server')} grow />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  item: { gap: 6, borderTopWidth: 1, paddingTop: 8 },
  row: { flexDirection: 'row', gap: 8 },
});
