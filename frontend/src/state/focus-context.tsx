import { createContext, useCallback, useContext, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import type { FocusRequest, MapView } from '@/components/map/map-types';

interface FocusValue {
  /** Dernière demande de déplacement de caméra (consommée par la carte). */
  focus: FocusRequest | null;
  focusOn: (req: Omit<FocusRequest, 'key'>) => void;
  /** La carte signale sa vue ; les autres écrans la lisent à leur ouverture (sans rendu à chaque mouvement). */
  reportView: (view: MapView) => void;
  lastView: () => MapView | null;
}

const FocusContext = createContext<FocusValue | null>(null);

/** Permet à n'importe quel écran (ex. liste des repères dans Réglages) de recentrer la carte. */
export function FocusProvider({ children }: PropsWithChildren) {
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const focusOn = useCallback((req: Omit<FocusRequest, 'key'>) => {
    setFocus((prev) => ({ ...req, key: (prev?.key ?? 0) + 1 }));
  }, []);
  const view = useRef<MapView | null>(null);
  const reportView = useCallback((next: MapView) => { view.current = next; }, []);
  const lastView = useCallback(() => view.current, []);
  const value = useMemo(() => ({ focus, focusOn, reportView, lastView }), [focus, focusOn, reportView, lastView]);
  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
}

export function useFocus(): FocusValue {
  const ctx = useContext(FocusContext);
  if (!ctx) throw new Error('useFocus doit être utilisé dans <FocusProvider>.');
  return ctx;
}
