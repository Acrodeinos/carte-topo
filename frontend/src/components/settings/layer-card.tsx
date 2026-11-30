import Slider from '@react-native-community/slider';
import { StyleSheet, Text, View } from 'react-native';

import { TopoToggle } from '@/components/ui/controls';
import { body, condensed, mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { layerDef, type LayerSetting } from '@/lib/ign-layers';

/**
 * Carte de couche (white paper §5.3) : fond `card`, bord `stroke`, rayon 12, padding 10 × 12, gap 4.
 * Ligne 1 : pastille 28 · nom + source · `TopoToggle`. Ligne 2 : OPACITÉ · curseur 0–100 pas 5 · valeur.
 * Bouger le curseur réactive la couche.
 */
export function LayerCard({ setting, onChange }: { setting: LayerSetting; onChange: (p: Partial<LayerSetting>) => void }) {
  const theme = useTheme();
  const def = layerDef(setting.id);
  const pct = Math.round(setting.opacity * 100);
  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.stroke }]}>
      <View style={styles.row}>
        <View style={[styles.swatch, { backgroundColor: def.swatch, borderColor: theme.handle }]} />
        <View style={styles.grow}>
          <Text style={[body(15, 'semibold'), { color: theme.text }]}>{def.label}</Text>
          <Text style={[mono(10.5), { color: theme.muted }]}>{def.sub}</Text>
        </View>
        <TopoToggle value={setting.on} onChange={(on) => onChange({ on })} label={`Afficher ${def.label}`} />
      </View>
      <View style={styles.row}>
        <Text style={[condensed(12, 'semibold', 0.6), { color: theme.muted }]}>OPACITÉ</Text>
        <Slider
          style={styles.slider}
          minimumValue={0}
          maximumValue={100}
          step={5}
          value={pct}
          onValueChange={(v) => onChange({ opacity: v / 100, on: true })}
          minimumTrackTintColor={theme.accent}
          maximumTrackTintColor={theme.stroke}
          thumbTintColor={theme.accent}
          accessibilityLabel={`Opacité ${def.label}`}
        />
        <Text style={[mono(12), styles.value, { color: setting.on ? theme.accent : theme.dim }]}>
          {setting.on ? `${pct} %` : 'off'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 10, paddingHorizontal: 12, gap: 4, borderRadius: Radius.card, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
  swatch: { width: 28, height: 28, borderRadius: Radius.pill6, borderWidth: 1 },
  slider: { flex: 1, height: 28 },
  value: { width: 40, textAlign: 'right' },
});
