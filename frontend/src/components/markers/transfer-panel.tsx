import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Note } from '@/components/settings/section';
import { SecondaryButton } from '@/components/ui/buttons';
import { SegmentedBar } from '@/components/ui/controls';
import { pickTextFile, saveFile } from '@/lib/files/transfer';
import { EXCHANGE_FORMATS, exportData, type ExchangeFormat } from '@/lib/geo/export';
import { importData } from '@/lib/geo/import';
import { useMarkers } from '@/state/markers-context';
import { useTracks } from '@/state/tracks-context';

const LABELS: Record<ExchangeFormat, string> = { gpx: 'GPX', geojson: 'GeoJSON', kml: 'KML' };

/** Export (repères + traces) et import GPX / GeoJSON / KML. */
export function TransferPanel() {
  const { markers, importPoints } = useMarkers();
  const { tracks, addTracks } = useTracks();
  const [format, setFormat] = useState<ExchangeFormat>('gpx');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const run = async (action: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      setMessage(await action());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Opération impossible.');
    } finally {
      setBusy(false);
    }
  };
  const exportAll = () => run(async () => {
    if (!markers.length && !tracks.length) return 'Rien à exporter pour le moment.';
    const points = markers.map(({ updatedAt, ...m }) => ({ ...m, time: updatedAt }));
    const file = exportData(format, { markers: points, tracks });
    await saveFile(file.name, file.content, file.mime);
    return `${markers.length} repère(s) et ${tracks.length} trace(s) exportés.`;
  });
  const importFile = () => run(async () => {
    const text = await pickTextFile();
    if (text === null) return null;
    const data = importData(text);
    const r = importPoints(data.markers);
    if (data.tracks.length) addTracks(data.tracks);
    return `${r.added} ajouté(s), ${r.updated} mis à jour, ${r.kept} déjà à jour · `
      + `${data.tracks.length} trace(s) · ${data.skipped} élément(s) invalide(s) ignoré(s).`;
  });

  return (
    <View style={styles.panel}>
      <SegmentedBar options={EXCHANGE_FORMATS} value={format} label={(f) => LABELS[f]} onChange={setFormat} />
      <View style={styles.row}>
        <SecondaryButton title={busy ? 'Patientez…' : 'Exporter'} onPress={() => void exportAll()} grow />
        <SecondaryButton title="Importer un fichier" onPress={() => void importFile()} grow />
      </View>
      {message && <Note text={message} />}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
});
