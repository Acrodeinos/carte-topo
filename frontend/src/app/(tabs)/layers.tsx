import { StyleSheet, TextInput, View } from 'react-native';

import { LayerCard } from '@/components/settings/layer-card';
import { OverlaySettings } from '@/components/settings/overlay-settings';
import { ScreenFrame } from '@/components/settings/screen-frame';
import { Note, Row, Section } from '@/components/settings/section';
import { SegmentedBar } from '@/components/ui/controls';
import { SectionLabel } from '@/components/ui/labels';
import { condensed, mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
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
const CONDENSED_SEG = condensed(13, 'semibold', 0.5);

/** Onglet Calques (white paper §5.3) : couches IGN, coordonnées, azimuts, nord de référence. */
export default function LayersScreen() {
  const theme = useTheme();
  const { settings, update, setLayer } = useSettings();

  return (
    <ScreenFrame kicker="Carte & mesures" title="Calques">
      <View style={styles.block}>
        <SectionLabel text="Couches superposées · du haut vers le bas" />
        {settings.layers.map((l) => <LayerCard key={l.id} setting={l} onChange={(p) => setLayer(l.id, p)} />)}
      </View>
      <OverlaySettings />
      <View style={styles.block}>
        <SectionLabel text="Coordonnées" />
        <SegmentedBar options={COORD_FORMATS} value={settings.coordFormat} label={(f) => COORD_LABELS[f]}
          onChange={(coordFormat) => update({ coordFormat })} />
        <Note text={`Exemple : ${formatCoord(SAMPLE, settings.coordFormat)}`} />
      </View>
      <View style={styles.block}>
        <SectionLabel text="Azimuts" />
        <SegmentedBar options={ANGLES} value={settings.angleUnit} label={(a) => ANGLE_LABELS[a]} font={CONDENSED_SEG}
          onChange={(angleUnit) => update({ angleUnit })} />
        <Note text="Millièmes OTAN : 6400 pour un tour complet." />
      </View>
      <View style={styles.block}>
        <SectionLabel text="Nord de référence" />
        <SegmentedBar options={NORTHS} value={settings.northRef} label={(n) => NORTH_LABELS[n]} font={CONDENSED_SEG}
          onChange={(northRef) => update({ northRef })} />
        <Note text={NORTH_HELP[settings.northRef]} />
      </View>
      {settings.northRef === 'magnetic' && (
        <Section title="Déclinaison magnétique">
          <Row title="Déclinaison (°, est +)" sub="valeur indiquée sur votre carte IGN" right={
            <TextInput
              defaultValue={String(settings.declination)}
              keyboardType="numbers-and-punctuation"
              accessibilityLabel="Déclinaison magnétique en degrés"
              onEndEditing={(e) => {
                const v = Number(e.nativeEvent.text.replace(',', '.'));
                if (Number.isFinite(v) && Math.abs(v) <= 30) update({ declination: v });
              }}
              style={[mono(13), styles.input, { color: theme.text, borderColor: theme.stroke, backgroundColor: theme.bg }]}
            />
          } />
        </Section>
      )}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  block: { gap: 6 },
  input: { width: 84, height: 40, borderWidth: 1, borderRadius: Radius.small, paddingHorizontal: 10, textAlign: 'right' },
});
