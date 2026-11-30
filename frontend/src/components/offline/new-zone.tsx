import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Note, Row } from '@/components/settings/section';
import { PrimaryButton, TagButton } from '@/components/ui/buttons';
import { body, mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LAYERS } from '@/lib/ign-layers';
import { boundsSizeKm, formatBytes, type Bounds } from '@/lib/offline/tile-calculator';
import { planZone, usedBytes } from '@/lib/offline/zones';
import { useOffline } from '@/state/offline-context';
import { useSettings } from '@/state/settings-context';

const MIN = 5;
const MAX = 19;

/** Nouvelle zone : emprise visible de la carte, niveaux de zoom, estimation avant téléchargement. */
export function NewZone({ bounds, zoom }: { bounds: Bounds; zoom: number }) {
  const theme = useTheme();
  const { zones, start } = useOffline();
  const { settings } = useSettings();
  const [name, setName] = useState('');
  const [minZoom, setMin] = useState(() => Math.max(MIN, Math.min(Math.round(zoom) - 3, 12)));
  const [maxZoom, setMax] = useState(() => Math.max(MIN, Math.min(Math.round(zoom) + 2, 16)));
  const layers = settings.layers.filter((l) => l.on && l.opacity > 0).map((l) => l.id);
  const request = { bounds, minZoom, maxZoom, layers };
  const plan = planZone(request, LAYERS, usedBytes(zones));
  const size = boundsSizeKm(bounds);

  const stepper = (label: string, value: number, set: (v: number) => void) => (
    <Row title={`${label} : ${value}`} right={
      <View style={styles.row}>
        <TagButton title="−" label={`${label} moins`} onPress={() => set(Math.max(MIN, value - 1))} />
        <TagButton title="+" label={`${label} plus`} onPress={() => set(Math.min(MAX, value + 1))} />
      </View>
    } />
  );

  return (
    <View style={styles.block}>
      <Note text={`Zone visible sur la carte : ${size.width.toFixed(1)} × ${size.height.toFixed(1)} km · ${layers.length} couche(s) active(s)`} />
      <TextInput value={name} onChangeText={(t) => setName(t.slice(0, 60))} placeholder="Nom de la zone"
        placeholderTextColor={theme.muted} accessibilityLabel="Nom de la zone"
        style={[body(15), styles.input, { color: theme.text, borderColor: theme.stroke, backgroundColor: theme.bg }]} />
      {stepper('Zoom minimum', minZoom, setMin)}
      {stepper('Zoom maximum', maxZoom, setMax)}
      <Note text={`${plan.total} tuiles · environ ${formatBytes(plan.bytes)}`} />
      {plan.refusal && <Text style={[mono(11), { color: theme.danger }]}>{plan.refusal}</Text>}
      <PrimaryButton title="Télécharger la zone" disabled={!!plan.refusal}
        onPress={() => { start(name, request); setName(''); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  row: { flexDirection: 'row', gap: 6 },
  input: { height: 44, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: 12 },
});
