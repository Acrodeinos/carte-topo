import { View } from 'react-native';

import { Note, Row, Section } from '@/components/settings/section';
import { SegmentedBar, TopoToggle } from '@/components/ui/controls';
import { useSettings } from '@/state/settings-context';

const OPACITIES = ['0.25', '0.5', '0.75', '1'] as const;

/** Calques vectoriels : grille MGRS, traces importées et leur opacité. */
export function OverlaySettings() {
  const { settings, update } = useSettings();
  return (
    <Section title="Grille & traces">
      <Row title="Grille MGRS" sub="mailles 100 km à 100 m selon le zoom" right={
        <TopoToggle value={settings.showGrid} onChange={(showGrid) => update({ showGrid })} label="Grille MGRS" />
      } />
      <Row title="Traces importées" sub="GPX, KML, GeoJSON" right={
        <TopoToggle value={settings.showTracks} onChange={(showTracks) => update({ showTracks })} label="Traces importées" />
      } />
      <View>
        <Note text="Opacité de la grille et des traces" />
        <SegmentedBar options={OPACITIES} value={String(settings.overlayOpacity) as (typeof OPACITIES)[number]}
          label={(v) => `${Number(v) * 100} %`} onChange={(v) => update({ overlayOpacity: Number(v) })} />
      </View>
    </Section>
  );
}
