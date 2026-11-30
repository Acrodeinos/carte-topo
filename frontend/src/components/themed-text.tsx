import { StyleSheet, Text, type TextProps } from 'react-native';

import { body, condensed, mono } from '@/constants/fonts';
import type { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

/** Texte de base aux polices du white paper (Barlow / Barlow Condensed / IBM Plex Mono). */
export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  return (
    <Text
      style={[
        { color: theme[themeColor ?? 'text'] },
        styles[type],
        type === 'linkPrimary' && { color: theme.accent },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: { ...body(16), lineHeight: 24 },
  small: { ...body(14, 'medium'), lineHeight: 20 },
  smallBold: { ...body(14, 'semibold'), lineHeight: 20 },
  title: { ...condensed(34, 'bold', 0.5), lineHeight: 34 },
  subtitle: { ...condensed(28, 'bold', 0.5), lineHeight: 34 },
  link: { ...body(14), lineHeight: 30 },
  linkPrimary: { ...body(14), lineHeight: 30 },
  code: { ...mono(12) },
});
