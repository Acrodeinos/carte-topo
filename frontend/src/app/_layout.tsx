import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { FocusProvider } from '@/state/focus-context';
import { MarkersProvider } from '@/state/markers-context';
import { SettingsProvider } from '@/state/settings-context';

SplashScreen.preventAutoHideAsync();

/** Providers globaux : réglages carte (persistés), repères (local-first + synchro), recentrage carte. */
export default function TabLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SettingsProvider>
        <MarkersProvider>
          <FocusProvider>
            <AnimatedSplashOverlay />
            <AppTabs />
          </FocusProvider>
        </MarkersProvider>
      </SettingsProvider>
    </ThemeProvider>
  );
}
