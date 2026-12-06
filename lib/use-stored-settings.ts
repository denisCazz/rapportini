import { useSyncExternalStore } from 'react';
import type { AziendaSettings } from '@/types';
import { SETTINGS_CHANGE_EVENT, STORAGE_KEY_SETTINGS } from '@/lib/storage';

const EMPTY: AziendaSettings = {};

let cachedRaw: string | null = null;
let cachedValue: AziendaSettings = EMPTY;

function getSnapshot(): AziendaSettings {
  const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedValue = raw ? (JSON.parse(raw) as AziendaSettings) : EMPTY;
    } catch {
      cachedValue = EMPTY;
    }
  }
  return cachedValue;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(SETTINGS_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(SETTINGS_CHANGE_EVENT, onChange);
  };
}

/**
 * Impostazioni azienda salvate in localStorage, lette senza useEffect.
 * Sul server e durante l'hydration restituisce `{}`, poi il valore reale.
 */
export function useStoredSettings(): AziendaSettings {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}
