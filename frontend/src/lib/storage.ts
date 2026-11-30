import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Persistance locale JSON (couche 2 du cache client, chapitre 05).
 * Jamais de secret ici. Lecture tolérante : une donnée corrompue renvoie la valeur par défaut.
 */
export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // Stockage plein ou indisponible : l'état reste en mémoire, l'utilisateur ne perd pas sa saisie.
    console.warn('Enregistrement local impossible :', key, error);
  }
}

export const StorageKeys = {
  settings: 'cartetopo.settings.v1',
  markers: 'cartetopo.markers.v1',
  outbox: 'cartetopo.outbox.v1',
  lastSync: 'cartetopo.lastSync.v1',
  tracks: 'cartetopo.tracks.v1',
  zones: 'cartetopo.zones.v1',
} as const;
