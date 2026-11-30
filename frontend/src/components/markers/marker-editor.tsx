import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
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

/** Bulle contextuelle (2 champs max, charte §4) : légende + type. Suppression masquée derrière une intention explicite. */
export function MarkerEditor({ draft, isNew, format, onSave, onDelete, onClose }: Props) {
  const theme = useTheme();
  const [legend, setLegend] = useState(draft.legend);
  const [kind, setKind] = useState<MarkerKind>(draft.kind);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const save = () => onSave({ ...draft, legend: legend.trim() || 'Repère', kind });

  return (
    <GlassSurface style={styles.box}>
      <ThemedText type="smallBold">{isNew ? 'Nouveau repère' : 'Repère'}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">{formatCoord(draft, format)}</ThemedText>
      <TextInput
        value={legend}
        onChangeText={(t) => setLegend(t.slice(0, 120))}
        onSubmitEditing={save}
        autoFocus={isNew}
        placeholder="Légende : gué, point de rendez-vous…"
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel="Légende du repère"
        style={[styles.input, { color: theme.text, borderColor: theme.glassBorder, backgroundColor: theme.backgroundElement }]}
      />
      <View style={styles.tags}>
        {KINDS.map((k) => (
          <Pressable key={k} onPress={() => setKind(k)} accessibilityRole="button" accessibilityState={{ selected: k === kind }}
            style={[styles.tag, { backgroundColor: k === kind ? theme.accent : theme.backgroundSelected }]}>
            <ThemedText type="smallBold" style={{ color: k === kind ? theme.background : theme.text }}>{KIND_LABELS[k]}</ThemedText>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        <Pressable onPress={onClose} accessibilityRole="button" style={[styles.btn, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText type="smallBold">Annuler</ThemedText>
        </Pressable>
        <Pressable onPress={save} accessibilityRole="button" style={[styles.btn, styles.grow, { backgroundColor: theme.accent }]}>
          <ThemedText type="smallBold" style={{ color: theme.background }}>Enregistrer le repère</ThemedText>
        </Pressable>
      </View>
      {onDelete && !confirmDelete && (
        <Pressable onPress={() => setConfirmDelete(true)} accessibilityRole="button" style={styles.link}>
          <ThemedText type="small" themeColor="textSecondary">Supprimer…</ThemedText>
        </Pressable>
      )}
      {onDelete && confirmDelete && (
        <Pressable onPress={onDelete} accessibilityRole="button" style={[styles.btn, { backgroundColor: theme.dangerSoft }]}>
          <ThemedText type="smallBold" style={{ color: theme.danger }}>Confirmer la suppression</ThemedText>
        </Pressable>
      )}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  input: { minHeight: 48, borderWidth: 1, borderRadius: Radius.input, paddingHorizontal: Spacing.three, fontSize: 17 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tag: { minHeight: 44, paddingHorizontal: Spacing.three, borderRadius: Radius.pill, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: Spacing.two },
  btn: { minHeight: 48, paddingHorizontal: Spacing.three, borderRadius: Radius.input, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
});
