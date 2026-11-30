import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LayerCard } from '@/components/settings/layer-card';
import { Row, Section, Segmented } from '@/components/settings/section';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { COORD_FORMATS, COORD_LABELS, formatCoord, type AngleUnit } from '@/lib/geo/format';
import type { NorthRef } from '@/lib/geo/measure';
import { useSettings } from '@/state/settings-context';

const ANGLES: AngleUnit[] = ['deg', 'mil', 'both'];
const ANGLE_LABELS: Record<AngleUnit, string> = { deg: 'Degrés', mil: 'Millièmes', both: 'Les deux' };
const NORTHS: NorthRef[] = ['true', 'grid', 'magnetic'];
const NORTH_LABELS: Record<NorthRef, string> = { true: 'Vrai', grid: 'Grille', magnetic: 'Magnétique' };
const NORTH_HELP: Record<NorthRef, string> = {
  true: 'Azimuts par rapport au nord géographique (lettre V).',
  grid: 'Azimuts par rapport au quadrillage MGRS de la carte (lettre G).',
  magnetic: 'Azimuts boussole (lettre M), corrigés de la déclinaison saisie ci-dessous.',
};
const SAMPLE = { latitude: 48.07734, longitude: 7.3582 };

/** Onglet Calques : couches IGN, coordonnées, azimuts, nord de référence. */
export default function LayersScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { settings, update, setLayer } = useSettings();

  return (
    <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={[styles.container, {
      paddingTop: Platform.OS === 'web' ? 88 : insets.top + Spacing.three,
      paddingBottom: insets.bottom + BottomTabInset + Spacing.four,
    }]}>
      <View style={styles.inner}>
        <ThemedText type="subtitle" style={styles.heading}>Calques</ThemedText>
        <Section title="COUCHES · DU HAUT VERS LE BAS">
          {settings.layers.map((l) => <LayerCard key={l.id} setting={l} onChange={(p) => setLayer(l.id, p)} />)}
        </Section>
        <Section title="COORDONNÉES">
          <Segmented options={COORD_FORMATS} value={settings.coordFormat} label={(f) => COORD_LABELS[f]}
            onChange={(coordFormat) => update({ coordFormat })} />
          <ThemedText type="small" themeColor="textSecondary">Exemple : {formatCoord(SAMPLE, settings.coordFormat)}</ThemedText>
        </Section>
        <Section title="AZIMUTS">
          <Segmented options={ANGLES} value={settings.angleUnit} label={(a) => ANGLE_LABELS[a]}
            onChange={(angleUnit) => update({ angleUnit })} />
          <ThemedText type="small" themeColor="textSecondary">Millièmes OTAN : 6400 pour un tour complet.</ThemedText>
        </Section>
        <Section title="NORD DE RÉFÉRENCE">
          <Segmented options={NORTHS} value={settings.northRef} label={(n) => NORTH_LABELS[n]}
            onChange={(northRef) => update({ northRef })} />
          <ThemedText type="small" themeColor="textSecondary">{NORTH_HELP[settings.northRef]}</ThemedText>
          {settings.northRef === 'magnetic' && (
            <Row title="Déclinaison (°, est +)" sub="Valeur indiquée sur votre carte IGN" right={
              <TextInput
                defaultValue={String(settings.declination)}
                keyboardType="numbers-and-punctuation"
                accessibilityLabel="Déclinaison magnétique en degrés"
                onEndEditing={(e) => {
                  const v = Number(e.nativeEvent.text.replace(',', '.'));
                  if (Number.isFinite(v) && Math.abs(v) <= 30) update({ declination: v });
                }}
                style={[styles.input, { color: theme.text, borderColor: theme.glassBorder, backgroundColor: theme.backgroundElement }]}
              />
            } />
          )}
        </Section>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingHorizontal: Spacing.three },
  inner: { width: '100%', maxWidth: MaxContentWidth, gap: Spacing.four },
  heading: { fontSize: 30, lineHeight: 38 },
  input: { width: 90, minHeight: 48, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, fontSize: 17, textAlign: 'right' },
});
