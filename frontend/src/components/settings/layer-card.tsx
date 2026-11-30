import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { layerDef, type LayerSetting } from '@/lib/ign-layers';

const STEPS = [0.25, 0.5, 0.75, 1];

/**
 * Carte de niveau 2 : une couche IGN (interrupteur + opacité par paliers).
 * Paliers plutôt que curseur : cibles larges, pas de dépendance supplémentaire.
 */
export function LayerCard({ setting, onChange }: { setting: LayerSetting; onChange: (p: Partial<LayerSetting>) => void }) {
  const theme = useTheme();
  const def = layerDef(setting.id);
  // Valeurs par défaut hors paliers (ex. relief 35 %) : on met en évidence le palier le plus proche
  const nearest = STEPS.reduce((a, b) => (Math.abs(b - setting.opacity) < Math.abs(a - setting.opacity) ? b : a));
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement, borderColor: theme.glassBorder }]}>
      <View style={styles.row}>
        <View style={[styles.swatch, { backgroundColor: def.swatch, borderColor: theme.glassBorder }]} />
        <View style={styles.grow}>
          <ThemedText style={styles.title}>{def.label}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">{def.sub}</ThemedText>
        </View>
        <Switch
          value={setting.on}
          onValueChange={(on) => onChange({ on })}
          accessibilityLabel={`Afficher ${def.label}`}
          trackColor={{ true: theme.accent, false: theme.backgroundSelected }}
        />
      </View>
      <View style={styles.row}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.micro}>OPACITÉ</ThemedText>
        {STEPS.map((v) => {
          const sel = setting.on && v === nearest;
          return (
            <Pressable key={v} onPress={() => onChange({ opacity: v, on: true })} accessibilityRole="button"
              accessibilityState={{ selected: sel }} accessibilityLabel={`Opacité ${v * 100} %`}
              style={[styles.step, { backgroundColor: sel ? theme.accent : theme.backgroundSelected }]}>
              <ThemedText type="smallBold" style={{ color: sel ? theme.background : theme.text }}>{v * 100} %</ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, gap: Spacing.two, borderRadius: Radius.card - 4, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  grow: { flex: 1 },
  swatch: { width: 28, height: 28, borderRadius: 8, borderWidth: 1 },
  title: { fontSize: 17, fontWeight: '600' },
  micro: { fontSize: 11, letterSpacing: 0.8, width: 64 },
  step: { flex: 1, minHeight: 44, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
});
