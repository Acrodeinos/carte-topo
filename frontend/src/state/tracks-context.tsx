import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import type { Track } from '@/lib/geo/transfer-types';
import { readJson, StorageKeys, writeJson } from '@/lib/storage';

/** Traces importées, conservées sur l'appareil (non synchronisées avec le serveur). */
interface TracksValue {
  tracks: Track[];
  /** Ajoute ou remplace (même identifiant) des traces. */
  addTracks: (items: Track[]) => void;
  removeTrack: (id: string) => void;
}

const TracksContext = createContext<TracksValue | null>(null);

const merge = (current: Track[], items: Track[]) =>
  [...items, ...current.filter((t) => !items.some((i) => i.id === t.id))];

export function TracksProvider({ children }: PropsWithChildren) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const ref = useRef(tracks);

  const commit = useCallback((next: Track[]) => {
    ref.current = next;
    setTracks(next);
    void writeJson(StorageKeys.tracks, next);
  }, []);

  useEffect(() => {
    void readJson<Track[]>(StorageKeys.tracks, []).then((saved) => {
      // Un import fait pendant la lecture n'est pas perdu
      ref.current = merge(saved, ref.current);
      setTracks(ref.current);
    });
  }, []);

  const addTracks = useCallback((items: Track[]) => commit(merge(ref.current, items)), [commit]);
  const removeTrack = useCallback((id: string) => commit(ref.current.filter((t) => t.id !== id)), [commit]);
  const value = useMemo(() => ({ tracks, addTracks, removeTrack }), [tracks, addTracks, removeTrack]);
  return <TracksContext.Provider value={value}>{children}</TracksContext.Provider>;
}

export function useTracks(): TracksValue {
  const ctx = useContext(TracksContext);
  if (!ctx) throw new Error('useTracks doit être utilisé dans <TracksProvider>.');
  return ctx;
}
