import '@/global.css';

import { Platform } from 'react-native';

/**
 * Charte « Carte topo militaire » — white paper docs/ATAK2026/WHITEPAPER-UI.md §2.1.
 * Palette olive/ambre identique en clair et en sombre (l'interface est toujours foncée).
 * Les anciens noms (background, glass…) sont conservés et pointent vers les nouveaux tokens.
 */
const Olive = {
  // Tokens du white paper
  bg: '#181B14',
  panel: 'rgba(24, 27, 20, 0.94)',
  sheet: 'rgba(24, 27, 20, 0.97)',
  card: '#20241A',
  control: '#2A2F22',
  stroke: '#3A3F2E',
  handle: '#4A4F3C',
  text: '#ECE8D8',
  textSoft: '#C9C7B2',
  muted: '#A9A893',
  dim: '#6B6E5C',
  accent: '#E4A72B',
  accentHover: '#F2C35E',
  accentDeep: '#3A3018',
  paper: '#F1EAD6',
  gridBlue: '#1F4E7A',
  mask: 'rgba(12, 14, 10, 0.55)',
  halo: 'rgba(31, 29, 26, 0.35)',
  // Alias historiques (composants realstack existants)
  background: '#181B14',
  backgroundElement: '#20241A',
  backgroundSelected: '#2A2F22',
  textSecondary: '#A9A893',
  accentSoft: '#F2C35E',
  glass: 'rgba(24, 27, 20, 0.94)',
  glassBorder: '#3A3F2E',
  danger: '#FF8F7A',
  dangerSoft: 'rgba(229, 72, 77, 0.18)',
  success: '#B5CF8A',
  successSoft: 'rgba(130, 170, 90, 0.18)',
} as const;

export const Colors = { light: Olive, dark: Olive } as const;

export type ThemeColor = keyof typeof Olive;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: { sans: 'var(--font-display)', serif: 'var(--font-serif)', rounded: 'var(--font-rounded)', mono: 'var(--font-mono)' },
});

export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 64 } as const;

/** Rayons du white paper §2.3 (carte 12, recherche 14, feuilles 22, chips 8, pastilles 6). */
export const Radius = { pill6: 6, chip: 8, small: 10, input: 12, search: 14, card: 12, tag: 8, zone: 14, sheet: 22, pill: 9999 } as const;

/** Repères de mise en page du white paper (points iOS = px CSS, canevas 390 × 844). */
export const Layout = {
  /** Haut du contenu sous la Dynamic Island. */
  top: 58,
  /** Marge de tout élément flottant sur la carte. */
  edge: 12,
  /** Hauteur de la barre d'onglets (8 + icône 22 + 3 + libellé + 30 de zone d'accueil). */
  tabBar: 92,
  /** Colonne de boutons de carte. */
  toolsTop: 196,
  /** « Ma position » et échelle, depuis le bas de l'écran. */
  locateBottom: 112,
  scaleBottom: 116,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
