import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { parseCoordinate } from '@/lib/geo/mgrs';
import type { LatLng } from '@/lib/geo/utm';
import { searchPlaces, type Place } from '@/lib/ign-geocode';

/** Recherche : coordonnées MGRS / « lat, lon » (hors ligne) ou adresse IGN (en ligne). */
export function SearchBar({ onGo }: { onGo: (to: LatLng) => void }) {
  const theme = useTheme();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);

  // Coordonnées ou saisie trop courte : pas de recherche d'adresse (liste masquée sans setState dans l'effet)
  const searching = !parseCoordinate(q) && q.trim().length >= 3;
  const shown = searching ? results : [];

  useEffect(() => {
    if (!searching) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      searchPlaces(q, ctrl.signal).then(setResults).catch(() => setResults([]));
    }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q, searching]);

  const go = (to: LatLng) => { onGo(to); setResults([]); setQ(''); };
  const submit = () => {
    const c = parseCoordinate(q);
    if (c) go(c);
    else if (shown[0]) go(shown[0].position);
  };

  return (
    <View style={styles.wrap}>
      <GlassSurface style={styles.bar}>
        <TextInput
          value={q}
          onChangeText={(t) => setQ(t.slice(0, 200))}
          onSubmitEditing={submit}
          returnKeyType="search"
          autoCorrect={false}
          placeholder="Lieu, adresse ou coordonnées MGRS"
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel="Rechercher un lieu ou des coordonnées"
          style={[styles.input, { color: theme.text }]}
        />
      </GlassSurface>
      {shown.length > 0 && (
        <GlassSurface style={styles.list}>
          {shown.map((r) => (
            <Pressable key={`${r.label}-${r.position.latitude}`} onPress={() => go(r.position)} accessibilityRole="button"
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
              <ThemedText numberOfLines={1} style={styles.label}>{r.label}</ThemedText>
              <ThemedText numberOfLines={1} type="small" themeColor="textSecondary">{r.context}</ThemedText>
            </Pressable>
          ))}
        </GlassSurface>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  bar: { paddingVertical: Spacing.one, paddingHorizontal: Spacing.three },
  input: { minHeight: 48, fontSize: 17 },
  list: { padding: Spacing.one, gap: 0 },
  item: { minHeight: 52, justifyContent: 'center', paddingHorizontal: Spacing.three, borderRadius: Radius.input },
  label: { fontSize: 17 },
  pressed: { opacity: 0.7 },
});
