import { useEffect, useState } from 'react';

import type { LatLng } from '@/lib/geo/utm';

/**
 * Altitude du point visé (RGE ALTI, Géoplateforme IGN), demandée 450 ms après l'arrêt du déplacement.
 * Hors ligne ou en erreur : null (affiché « — m »), jamais d'écran bloqué.
 */
export function useAltitude(at: LatLng): number | null {
  const [z, setZ] = useState<number | null>(null);
  // Arrondi ~20 m : évite une requête à chaque pixel de déplacement
  const lat = Math.round(at.latitude * 5000) / 5000;
  const lon = Math.round(at.longitude * 5000) / 5000;

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const url = 'https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json'
          + `?lon=${lon}&lat=${lat}&resource=ign_rge_alti_wld&zonly=true`;
        const res = await fetch(url, { signal: ctrl.signal });
        const body = (await res.json()) as { elevations?: number[] };
        const v = body.elevations?.[0];
        setZ(typeof v === 'number' && v > -500 ? v : null);
      } catch {
        if (!ctrl.signal.aborted) setZ(null);
      }
    }, 450);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [lat, lon]);

  return z;
}
