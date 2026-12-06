'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { auth } from './auth';
import { api } from './api';
import { storage } from './storage';
import { useStoredSettings } from './use-stored-settings';
import type { AziendaSettings } from '@/types';

function withoutUndefined(obj: Partial<AziendaSettings>): Partial<AziendaSettings> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined && value !== null)
  ) as Partial<AziendaSettings>;
}

/**
 * Impostazioni azienda: localStorage (subito) + server (appena arrivano)
 * + modifiche locali della pagina. Precedenza in quest'ordine, l'ultimo vince.
 */
export function useSettings(enabled = true) {
  const stored = useStoredSettings();
  const [remote, setRemote] = useState<Partial<AziendaSettings>>({});
  const [overrides, setOverrides] = useState<Partial<AziendaSettings>>({});

  useEffect(() => {
    if (!enabled || !auth.isAuthenticated()) return;
    let cancelled = false;
    api
      .getSettings()
      .then((apiSettings) => {
        if (!cancelled) setRemote(withoutUndefined(apiSettings));
      })
      .catch(() => {
        // offline o errore: restano le impostazioni locali
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const settings = useMemo<AziendaSettings>(
    () => ({ ...stored, ...remote, ...overrides }),
    [stored, remote, overrides]
  );

  const saveSettings = useCallback(
    (newSettings: Partial<AziendaSettings>) => {
      setOverrides((prev) => ({ ...prev, ...newSettings }));
      if (newSettings.darkMode !== undefined) {
        storage.saveSettings({ ...settings, ...newSettings });
      }
    },
    [settings]
  );

  return { settings, setSettings: saveSettings };
}
