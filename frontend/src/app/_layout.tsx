import { useFonts } from 'expo-font';
import { DarkTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import AppTabs from '@/components/app-tabs';
import { FontFiles } from '@/constants/fonts';
import { Colors } from '@/constants/theme';
import { FocusProvider } from '@/state/focus-context';
import { MarkersProvider } from '@/state/markers-context';
import { SettingsProvider } from '@/state/settings-context';
import { TracksProvider } from '@/state/tracks-context';

SplashScreen.preventAutoHideAsync();

/** Thème de navigation aux couleurs olive/ambre du white paper (interface toujours foncée). */
const NavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: Colors.dark.bg,
    card: Colors.dark.bg,
    text: Colors.dark.text,
    border: Colors.dark.stroke,
    primary: Colors.dark.accent,
  },
};

/** Providers globaux : polices, réglages carte (persistés), repères (local-first + synchro), recentrage carte. */
export default function TabLayout() {
  // Barlow / Barlow Condensed / IBM Plex Mono ; en cas d'échec on affiche quand même (repli système).
  const [loaded, error] = useFonts(FontFiles);
  const ready = loaded || !!error;
  useEffect(() => { if (ready) void SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;

  return (
    <ThemeProvider value={NavTheme}>
      <SettingsProvider>
        <MarkersProvider>
          <TracksProvider>
            <FocusProvider>
              <AppTabs />
            </FocusProvider>
          </TracksProvider>
        </MarkersProvider>
      </SettingsProvider>
    </ThemeProvider>
  );
}
