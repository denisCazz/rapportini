'use client';

import { useCallback, useEffect, useState } from 'react';
import { auth } from '@/lib/auth';
import { deleteDraft, getDrafts, isDraftMeaningful, parseRapportinoDraftPayload } from '@/lib/drafts';
import { listPendingRapportini, type PendingRapportino } from '@/lib/offline-queue';
import { TIPOLOGIA_INTERVENTO_LABELS } from '@/lib/rapportino-constants';
import type { TipologiaIntervento } from '@/types';

export interface BozzaLocale {
  id: string;
  cliente: string;
  citta: string;
  tipologia: string;
  stufa: string;
  step: number;
  timestamp: number;
}

function text(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

/** Bozze del nuovo rapportino salvate in questo browser per l'utente corrente. */
function readBozze(): BozzaLocale[] {
  const userId = auth.getUser()?.id;
  if (!userId) return [];
  return getDrafts()
    .filter((d) => d.userId === userId && !d.id.startsWith('edit_') && isDraftMeaningful(d))
    .map((d) => {
      const { form } = parseRapportinoDraftPayload(d.data);
      const cliente = (form.cliente ?? {}) as Record<string, unknown>;
      const intervento = (form.intervento ?? {}) as Record<string, unknown>;
      const tipologia = text(intervento.tipologiaIntervento) as TipologiaIntervento;
      return {
        id: d.id,
        cliente: [text(cliente.nome), text(cliente.cognome)].filter(Boolean).join(' '),
        citta: text(cliente.citta),
        tipologia: TIPOLOGIA_INTERVENTO_LABELS[tipologia] ?? '',
        stufa: [text(intervento.marca), text(intervento.modello)].filter(Boolean).join(' '),
        step: Math.max(1, Number(d.step) || 1),
        timestamp: d.timestamp,
      };
    })
    .sort((a, b) => b.timestamp - a.timestamp);
}

/** Bozze locali + rapportini compilati offline in coda di invio. */
export function useBozze(enabled: boolean) {
  const [bozze, setBozze] = useState<BozzaLocale[]>(() => (enabled ? readBozze() : []));
  const [inCoda, setInCoda] = useState<PendingRapportino[]>([]);

  const refresh = useCallback(() => {
    setBozze(readBozze());
    return listPendingRapportini()
      .then(setInCoda)
      .catch(() => setInCoda([]));
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    // Bozze e coda lette nel callback: aggiornate anche quando si torna sulla pagina
    Promise.resolve()
      .then(() => {
        if (!cancelled) setBozze(readBozze());
        return listPendingRapportini();
      })
      .then((list) => {
        if (!cancelled) setInCoda(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const eliminaBozza = useCallback((id: string) => {
    deleteDraft(id);
    setBozze(readBozze());
  }, []);

  return { bozze, inCoda, refresh, eliminaBozza };
}
