import { StyleSheet, Text, View } from 'react-native';

import { MapIconButton } from '@/components/ui/buttons';
import { Icon, NorthArrow } from '@/components/ui/icon';
import { condensed } from '@/constants/fonts';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface Props {
  marking: boolean;
  heading: number;
  onToggleMark: () => void;
  onNorth: () => void;
  onFrance: () => void;
  onOffline: () => void;
}

/**
 * Colonne de boutons de carte (white paper §5.1 : R 12, T 196, gap 8, boutons 48).
 * Choix utilisateur : le pin (repères) remplace le bouton Calques de la maquette.
 */
export function MapTools({ marking, heading, onToggleMark, onNorth, onFrance, onOffline }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.col}>
      <MapIconButton label={marking ? 'Quitter le mode marquer' : 'Marquer un point'} active={marking} onPress={onToggleMark}>
        <Icon name="pin" size={22} strokeWidth={1.8} color={marking ? theme.accent : theme.text} />
      </MapIconButton>
      <MapIconButton label="Orienter vers le nord" onPress={onNorth}>
        <View style={styles.north}>
          <NorthArrow north={theme.accent} south={theme.dim} rotate={-heading} />
          <Text style={[condensed(10), styles.n, { color: theme.text }]}>N</Text>
        </View>
      </MapIconButton>
      <MapIconButton label="Voir la France entière" onPress={onFrance}>
        <Icon name="frame" size={22} strokeWidth={1.8} color={theme.text} />
      </MapIconButton>
      <MapIconButton label="Télécharger la zone pour le hors ligne" onPress={onOffline}>
        <Icon name="download" size={22} strokeWidth={1.8} color={theme.text} />
      </MapIconButton>
    </View>
  );
}

const styles = StyleSheet.create({
  col: { gap: Spacing.two },
  north: { alignItems: 'center' },
  n: { lineHeight: 10 },
});
