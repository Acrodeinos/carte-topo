import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren } from 'react';

import type { FocusRequest } from '@/components/map/map-types';

interface FocusValue {
  /** Dernière demande de déplacement de caméra (consommée par la carte). */
  focus: FocusRequest | null;
  focusOn: (req: Omit<FocusRequest, 'key'>) => void;
}

const FocusContext = createContext<FocusValue | null>(null);

/** Permet à n'importe quel écran (ex. liste des repères dans Réglages) de recentrer la carte. */
export function FocusProvider({ children }: PropsWithChildren) {
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const focusOn = useCallback((req: Omit<FocusRequest, 'key'>) => {
    setFocus((prev) => ({ ...req, key: (prev?.key ?? 0) + 1 }));
  }, []);
  const value = useMemo(() => ({ focus, focusOn }), [focus, focusOn]);
  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
}

export function useFocus(): FocusValue {
  const ctx = useContext(FocusContext);
  if (!ctx) throw new Error('useFocus doit être utilisé dans <FocusProvider>.');
  return ctx;
}
