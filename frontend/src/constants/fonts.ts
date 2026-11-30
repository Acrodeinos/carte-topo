import type { TextStyle } from 'react-native';

/**
 * Typographie du white paper §2.2 : Barlow (corps), Barlow Condensed (libellés MAJUSCULES),
 * IBM Plex Mono (données, coordonnées). Polices chargées dans app/_layout.tsx via expo-font.
 */
export const FontFiles = {
  Barlow_400Regular: require('@expo-google-fonts/barlow/400Regular/Barlow_400Regular.ttf'),
  Barlow_500Medium: require('@expo-google-fonts/barlow/500Medium/Barlow_500Medium.ttf'),
  Barlow_600SemiBold: require('@expo-google-fonts/barlow/600SemiBold/Barlow_600SemiBold.ttf'),
  BarlowCondensed_600SemiBold: require('@expo-google-fonts/barlow-condensed/600SemiBold/BarlowCondensed_600SemiBold.ttf'),
  BarlowCondensed_700Bold: require('@expo-google-fonts/barlow-condensed/700Bold/BarlowCondensed_700Bold.ttf'),
  IBMPlexMono_400Regular: require('@expo-google-fonts/ibm-plex-mono/400Regular/IBMPlexMono_400Regular.ttf'),
  IBMPlexMono_500Medium: require('@expo-google-fonts/ibm-plex-mono/500Medium/IBMPlexMono_500Medium.ttf'),
};

type Weight = 'regular' | 'medium' | 'semibold' | 'bold';

/** Corps de texte — Barlow 400/500/600. */
export function body(size: number, weight: Weight = 'regular'): TextStyle {
  const family = weight === 'semibold' || weight === 'bold' ? 'Barlow_600SemiBold' : weight === 'medium' ? 'Barlow_500Medium' : 'Barlow_400Regular';
  return { fontFamily: family, fontSize: size };
}

/** Libellés condensés (souvent en MAJUSCULES) — Barlow Condensed 600/700 ; tracking en points. */
export function condensed(size: number, weight: 'semibold' | 'bold' = 'bold', tracking = 0): TextStyle {
  return {
    fontFamily: weight === 'semibold' ? 'BarlowCondensed_600SemiBold' : 'BarlowCondensed_700Bold',
    fontSize: size,
    letterSpacing: tracking,
  };
}

/** Données et coordonnées — IBM Plex Mono 400/500, chiffres tabulaires. */
export function mono(size: number, weight: 'regular' | 'medium' = 'regular', tracking = 0): TextStyle {
  return {
    fontFamily: weight === 'medium' ? 'IBMPlexMono_500Medium' : 'IBMPlexMono_400Regular',
    fontSize: size,
    letterSpacing: tracking,
    fontVariant: ['tabular-nums'],
  };
}

export const AppFont = { body, condensed, mono };
