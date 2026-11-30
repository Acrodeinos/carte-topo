import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Note } from '@/components/settings/section';
import { SecondaryButton } from '@/components/ui/buttons';
import { body, mono } from '@/constants/fonts';
import { useTheme } from '@/hooks/use-theme';
import { formatDistance } from '@/lib/geo/format';
import { trackStats } from '@/lib/geo/profile';
import type { Track } from '@/lib/geo/transfer-types';
import { useTracks } from '@/state/tracks-context';
import { ElevationProfile } from './elevation-profile';

/** Traces importées : distance, dénivelés, profil, affichage sur la carte, suppression confirmée. */
export function TrackList({ onShow }: { onShow: (track: Track) => void }) {
  const { tracks } = useTracks();
  if (tracks.length === 0) return <Note text="Aucune trace. Importez un fichier GPX, KML ou GeoJSON." />;
  return <View style={styles.list}>{tracks.map((t) => <TrackItem key={t.id} track={t} onShow={() => onShow(t)} />)}</View>;
}

function TrackItem({ track, onShow }: { track: Track; onShow: () => void }) {
  const theme = useTheme();
  const { removeTrack } = useTracks();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const stats = useMemo(() => trackStats(track), [track]);
  return (
    <View style={[styles.item, { borderTopColor: theme.control }]}>
      <Text numberOfLines={2} style={[body(15, 'semibold'), { color: theme.text }]}>{track.name}</Text>
      <Text style={[mono(10.5), { color: theme.muted }]}>
        {formatDistance(stats.distance)} · D+ {Math.round(stats.gain)} m · D− {Math.round(stats.loss)} m
      </Text>
      {open && <ElevationProfile stats={stats} />}
      <View style={styles.row}>
        <SecondaryButton title="Voir" onPress={onShow} grow />
        <SecondaryButton title={open ? 'Masquer' : 'Profil'} onPress={() => setOpen((v) => !v)} grow />
        <SecondaryButton title={confirm ? 'Confirmer' : 'Supprimer…'} danger={confirm} grow
          onPress={() => (confirm ? removeTrack(track.id) : setConfirm(true))} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  item: { gap: 6, borderTopWidth: 1, paddingTop: 8 },
  row: { flexDirection: 'row', gap: 6 },
});
