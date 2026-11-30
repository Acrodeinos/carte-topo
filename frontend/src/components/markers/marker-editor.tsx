import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { PrimaryButton, SecondaryButton } from '@/components/ui/buttons';
import { OutlineChip } from '@/components/ui/controls';
import { SectionLabel, SheetHandle } from '@/components/ui/labels';
import { body, condensed, mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatCoord, type CoordFormat } from '@/lib/geo/format';
import { KIND_LABELS, KINDS, type Marker, type MarkerKind } from '@/state/markers-store';

interface Props {
  draft: Omit<Marker, 'updatedAt'>;
  isNew: boolean;
  format: CoordFormat;
  onSave: (m: Omit<Marker, 'updatedAt'>) => void;
  onDelete?: () => void;
  onClose: () => void;
}

/**
 * Feuille « repère » (white paper §3.2) : fond `bg`, coins 22 en haut, poignée, padding 8/16/12.
 * Deux champs seulement (légende + type) ; suppression derrière une intention explicite.
 */
export function MarkerEditor({ draft, isNew, format, onSave, onDelete, onClose }: Props) {
  const theme = useTheme();
  const [legend, setLegend] = useState(draft.legend);
  const [kind, setKind] = useState<MarkerKind>(draft.kind);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const save = () => onSave({ ...draft, legend: legend.trim() || 'Repère', kind });

  return (
    <View style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.stroke }]}>
      <SheetHandle />
      <View style={styles.head}>
        <Text style={[condensed(22, 'bold', 0.5), { color: theme.text }]}>{isNew ? 'Nouveau repère' : 'Repère'}</Text>
        <Text style={[mono(12), { color: theme.accent }]}>{formatCoord(draft, format)}</Text>
      </View>
      {(draft.description || draft.altitude !== undefined) && (
        <Text numberOfLines={3} style={[body(14), { color: theme.textSoft }]}>
          {[draft.altitude !== undefined && `Alt. ${Math.round(draft.altitude)} m`, draft.description].filter(Boolean).join(' · ')}
        </Text>
      )}
      <SectionLabel text="Légende" />
      <TextInput
        value={legend}
        onChangeText={(t) => setLegend(t.slice(0, 120))}
        onSubmitEditing={save}
        autoFocus={isNew}
        placeholder="Gué, point de rendez-vous, poste d'observation…"
        placeholderTextColor={theme.muted}
        accessibilityLabel="Légende du repère"
        style={[body(16), styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.stroke }]}
      />
      <View style={styles.chips}>
        {KINDS.map((k) => (
          <OutlineChip key={k} title={KIND_LABELS[k].toUpperCase()} selected={k === kind} onPress={() => setKind(k)}
            height={34} font={condensed(13, 'semibold', 0.5)} />
        ))}
      </View>
      <View style={styles.row}>
        <SecondaryButton title="Annuler" onPress={onClose} />
        <View style={styles.grow}><PrimaryButton title={isNew ? 'Enregistrer le repère' : 'Enregistrer'} onPress={save} /></View>
      </View>
      {onDelete && !confirmDelete && (
        <Pressable onPress={() => setConfirmDelete(true)} accessibilityRole="button" style={styles.link}>
          <Text style={[condensed(13, 'semibold', 0.8), { color: theme.muted }]}>SUPPRIMER…</Text>
        </Pressable>
      )}
      {onDelete && confirmDelete && <SecondaryButton title="Confirmer la suppression" onPress={onDelete} danger />}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    paddingTop: 8, paddingHorizontal: 16, paddingBottom: 12, gap: 10,
    borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet, borderTopWidth: 1,
  },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  input: { height: 44, paddingHorizontal: 12, borderRadius: Radius.input, borderWidth: 1 },
  chips: { flexDirection: 'row', gap: 6 },
  row: { flexDirection: 'row', gap: 8 },
  grow: { flex: 1 },
  link: { minHeight: 36, justifyContent: 'center', alignSelf: 'flex-start' },
});
