import type { LatLng } from './geo/utm';

/**
 * Recherche d'adresses et de lieux : géocodeur public de la Géoplateforme IGN.
 * Appel direct depuis l'appareil (aucune donnée centrale créée ni stockée côté serveur).
 */
export interface Place { label: string; context: string; position: LatLng }

interface Feature {
  geometry?: { coordinates?: [number, number] };
  properties?: { label?: string; name?: string; context?: string };
}

export async function searchPlaces(q: string, signal?: AbortSignal): Promise<Place[]> {
  const query = q.trim().slice(0, 200);
  if (query.length < 3) return [];
  const url = `https://data.geopf.fr/geocodage/search?limit=6&q=${encodeURIComponent(query)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return [];
    const body = (await res.json()) as { features?: Feature[] };
    return (body.features ?? []).flatMap((f) => {
      const c = f.geometry?.coordinates;
      if (!c) return [];
      return [{
        label: f.properties?.label ?? f.properties?.name ?? query,
        context: f.properties?.context ?? '',
        position: { latitude: c[1], longitude: c[0] },
      }];
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
