import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { LatLng } from '@/lib/geo/utm';

export type LocationState = 'unknown' | 'granted' | 'denied';

/**
 * Position GPS. Aucune demande au lancement : l'autorisation est demandée
 * au premier appui sur « Ma position » (choix utilisateur), puis suivie en continu.
 */
export function useUserLocation() {
  const [position, setPosition] = useState<LatLng | null>(null);
  const [state, setState] = useState<LocationState>('unknown');
  const sub = useRef<Location.LocationSubscription | null>(null);

  const watch = useCallback(async () => {
    if (sub.current) return;
    sub.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, distanceInterval: 3 },
      (loc) => setPosition({ latitude: loc.coords.latitude, longitude: loc.coords.longitude })
    );
  }, []);

  // Si l'autorisation a déjà été donnée lors d'un lancement précédent : suivi silencieux.
  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then((p) => {
        if (p.granted) { setState('granted'); void watch(); }
        else if (!p.canAskAgain) setState('denied');
      })
      .catch(() => undefined);
    return () => { sub.current?.remove(); sub.current = null; };
  }, [watch]);

  /** Appui sur « Ma position » : affiche la demande système la première fois. Renvoie la position si connue. */
  const request = useCallback(async (): Promise<LatLng | null> => {
    try {
      const p = await Location.requestForegroundPermissionsAsync();
      if (!p.granted) { setState('denied'); return null; }
      setState('granted');
      void watch();
      const last = await Location.getLastKnownPositionAsync();
      const loc = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));
      const here = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
      setPosition(here);
      return here;
    } catch {
      return null;
    }
  }, [watch]);

  return { position, state, request };
}
