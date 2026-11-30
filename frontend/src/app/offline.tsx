import { useRouter } from 'expo-router';
import { useState } from 'react';

import { NewZone } from '@/components/offline/new-zone';
import { ZoneCard } from '@/components/offline/zone-card';
import { ScreenFrame } from '@/components/settings/screen-frame';
import { Note, Section } from '@/components/settings/section';
import { SecondaryButton } from '@/components/ui/buttons';
import { offlineSupported } from '@/lib/offline/tile-store';
import { formatBytes } from '@/lib/offline/tile-calculator';
import { QUOTA_BYTES, usedBytes } from '@/lib/offline/zones';
import { useFocus } from '@/state/focus-context';
import { useOffline } from '@/state/offline-context';

/** Cartes hors ligne : télécharger la zone visible, suivre, voir et purger les zones. */
export default function OfflineScreen() {
  const router = useRouter();
  const { zones } = useOffline();
  const { lastView, focusOn } = useFocus();
  // Vue de la carte à l'ouverture de l'écran
  const [view] = useState(lastView);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <ScreenFrame kicker="Sans réseau" title="Cartes hors ligne">
      <SecondaryButton title="‹ Retour" onPress={back} />
      <Section title="Nouvelle zone">
        {!offlineSupported ? <Note text="Ce navigateur ne permet pas le stockage hors ligne (https ou localhost requis)." />
          : view?.bounds ? <NewZone bounds={view.bounds} zoom={view.zoom} />
            : <Note text="Cadrez d’abord la zone voulue sur la carte, puis revenez ici." />}
      </Section>
      <Section title={`Zones · ${formatBytes(usedBytes(zones))} sur ${formatBytes(QUOTA_BYTES)}`}>
        {zones.length === 0 && <Note text="Aucune zone téléchargée." />}
        {zones.map((z) => (
          <ZoneCard key={z.id} zone={z} onShow={() => {
            const { west, east, south, north } = z.bounds;
            focusOn({ center: { latitude: (south + north) / 2, longitude: (west + east) / 2 }, zoom: Math.max(z.minZoom, z.maxZoom - 2) });
            router.dismissTo('/');
          }} />
        ))}
      </Section>
      <Note text="Garder l’application ouverte pendant le téléchargement. Données © IGN, Licence Ouverte Etalab 2.0." />
    </ScreenFrame>
  );
}
