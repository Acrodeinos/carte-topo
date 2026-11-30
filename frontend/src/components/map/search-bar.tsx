import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { TagButton } from '@/components/ui/buttons';
import { Icon } from '@/components/ui/icon';
import { body, mono } from '@/constants/fonts';
import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { parseCoordinate } from '@/lib/geo/mgrs';
import type { LatLng } from '@/lib/geo/utm';
import { searchPlaces, type Place } from '@/lib/ign-geocode';

/**
 * Barre de recherche (white paper §5.1) : h 48, `panel(radius: 14)`, padding 14/6, gap 8 ;
 * loupe 18, champ Barlow 16, bouton GRID (saisie de coordonnées MGRS / « lat, lon », utilisable hors ligne).
 */
export function SearchBar({ onGo }: { onGo: (to: LatLng) => void }) {
  const theme = useTheme();
  const input = useRef<TextInput>(null);
  const [q, setQ] = useState('');
  const [gridMode, setGridMode] = useState(false);
  const [results, setResults] = useState<Place[]>([]);
  const searching = !parseCoordinate(q) && q.trim().length >= 3;
  const shown = searching ? results : [];

  useEffect(() => {
    if (!searching) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => { searchPlaces(q, ctrl.signal).then(setResults).catch(() => setResults([])); }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q, searching]);

  const go = (to: LatLng) => { onGo(to); setResults([]); setQ(''); setGridMode(false); input.current?.blur(); };
  const submit = () => {
    const c = parseCoordinate(q);
    if (c) go(c);
    else if (shown[0]) go(shown[0].position);
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.bar, { backgroundColor: theme.panel, borderColor: theme.stroke }]}>
        <Icon name="search" size={18} color={theme.textSoft} />
        <TextInput
          ref={input}
          value={q}
          onChangeText={(t) => setQ(t.slice(0, 200))}
          onSubmitEditing={submit}
          returnKeyType="search"
          autoCorrect={false}
          placeholder={gridMode ? '32U LU 77713 26200 ou 48.077, 7.358' : 'Lieu, adresse ou coordonnées MGRS'}
          placeholderTextColor={theme.muted}
          accessibilityLabel="Rechercher"
          style={[body(16), styles.input, { color: theme.text }]}
        />
        <TagButton title="GRID" label="Saisir des coordonnées" onPress={() => { setGridMode(true); input.current?.focus(); }} />
      </View>
      {shown.length > 0 && (
        <View style={[styles.list, { backgroundColor: theme.panel, borderColor: theme.stroke }]}>
          {shown.map((r) => (
            <Pressable key={`${r.label}-${r.position.latitude}`} onPress={() => go(r.position)} accessibilityRole="button"
              style={({ pressed }) => [styles.item, { borderBottomColor: theme.control }, pressed && styles.pressed]}>
              <Text numberOfLines={1} style={[body(15, 'medium'), { color: theme.text }]}>{r.label}</Text>
              <Text numberOfLines={1} style={[mono(10.5), { color: theme.muted }]}>{r.context}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 48,
    paddingLeft: 14, paddingRight: 6, borderRadius: Radius.search, borderWidth: 1,
  },
  input: { flex: 1, minWidth: 0, height: 40 },
  list: { borderRadius: Radius.search, borderWidth: 1, overflow: 'hidden' },
  item: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 14, borderBottomWidth: 1 },
  pressed: { opacity: 0.7 },
});
