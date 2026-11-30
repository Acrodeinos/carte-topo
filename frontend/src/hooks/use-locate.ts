import { useState } from 'react';

import type { LatLng } from '@/lib/geo/utm';
import { useFocus } from '@/state/focus-context';
import { useUserLocation } from './use-user-location';

/** « Ma position » : demande l'autorisation au premier appui, recentre la carte ou explique l'échec. */
export function useLocate(zoom: number) {
  const { position, state, request } = useUserLocation();
  const { focusOn } = useFocus();
  const [notice, setNotice] = useState<string | null>(null);

  const locate = async () => {
    const here: LatLng | null = position ?? (await request());
    if (here) focusOn({ center: here, zoom: Math.max(zoom, 16) });
    else setNotice(state === 'denied'
      ? 'Position refusée : autorisez la localisation dans les réglages du téléphone.'
      : 'Position indisponible pour le moment.');
  };

  return { position, locate, notice, dismiss: () => setNotice(null) };
}
