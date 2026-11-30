import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import type { AngleUnit, CoordFormat } from '@/lib/geo/format';
import type { NorthRef } from '@/lib/geo/measure';
import { normalizeLayers, type LayerId, type LayerSetting } from '@/lib/ign-layers';
import { readJson, StorageKeys, writeJson } from '@/lib/storage';

/** Réglages de la carte et des mesures, persistés sur l'appareil. */
export interface MapSettings {
  layers: LayerSetting[];
  coordFormat: CoordFormat;
  angleUnit: AngleUnit;
  northRef: NorthRef;
  /** Déclinaison magnétique saisie (°, est positif). */
  declination: number;
  showMarkers: boolean;
  showGrid: boolean;
  showTracks: boolean;
  /** Opacité de la grille et des traces (0 à 1). */
  overlayOpacity: number;
}

const DEFAULTS: MapSettings = {
  layers: normalizeLayers(null),
  coordFormat: 'MGRS',
  angleUnit: 'both',
  northRef: 'true',
  declination: 2,
  showMarkers: true,
  showGrid: false,
  showTracks: true,
  overlayOpacity: 0.75,
};

interface SettingsValue {
  settings: MapSettings;
  ready: boolean;
  update: (patch: Partial<MapSettings>) => void;
  setLayer: (id: LayerId, patch: Partial<LayerSetting>) => void;
}

const SettingsContext = createContext<SettingsValue | null>(null);

export function SettingsProvider({ children }: PropsWithChildren) {
  const [settings, setSettings] = useState<MapSettings>(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    readJson<Partial<MapSettings>>(StorageKeys.settings, {}).then((saved) => {
      if (!alive) return;
      // L'ordre des couches est imposé par l'app ; seuls état et opacité viennent du stockage.
      setSettings({ ...DEFAULTS, ...saved, layers: normalizeLayers(saved.layers) });
      setReady(true);
    });
    return () => { alive = false; };
  }, []);

  const update = useCallback((patch: Partial<MapSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void writeJson(StorageKeys.settings, next);
      return next;
    });
  }, []);

  const setLayer = useCallback((id: LayerId, patch: Partial<LayerSetting>) => {
    setSettings((prev) => {
      const next = { ...prev, layers: prev.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) };
      void writeJson(StorageKeys.settings, next);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ settings, ready, update, setLayer }), [settings, ready, update, setLayer]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings doit être utilisé dans <SettingsProvider>.');
  return ctx;
}
