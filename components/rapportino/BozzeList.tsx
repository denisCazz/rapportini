'use client';

import Link from 'next/link';
import { format, formatDistanceToNow } from 'date-fns';
import { it } from 'date-fns/locale';
import { CloudUpload, FilePen, Trash2 } from 'lucide-react';
import { buttonVariants, Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { BozzaLocale } from '@/lib/use-bozze';
import type { PendingRapportino } from '@/lib/offline-queue';

const TOTAL_STEPS = 5;

/** Bozze salvate sul dispositivo + rapportini compilati offline in attesa di invio. */
export default function BozzeList({
  bozze,
  inCoda,
  isOnline,
  syncing,
  onDeleteBozza,
  onSync,
}: {
  bozze: BozzaLocale[];
  inCoda: PendingRapportino[];
  isOnline: boolean;
  syncing: boolean;
  onDeleteBozza: (id: string) => void;
  onSync: () => void;
}) {
  if (bozze.length === 0 && inCoda.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
        <FilePen className="mx-auto h-8 w-8 text-muted-foreground" />
        <p className="mt-3 font-medium text-foreground">Nessuna bozza</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Se interrompi un rapportino a metà, lo ritrovi qui per completarlo.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {bozze.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <header className="border-b border-border px-5 py-3">
            <h3 className="font-heading text-sm font-semibold text-foreground">Da completare</h3>
            <p className="text-xs text-muted-foreground">Salvate su questo dispositivo</p>
          </header>
          <ul className="divide-y divide-border">
            {bozze.map((b) => (
              <li key={b.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {b.cliente || 'Cliente non ancora inserito'}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[b.tipologia, b.stufa, b.citta].filter(Boolean).join(' · ') || 'Dati intervento da compilare'}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(b.step / TOTAL_STEPS) * 100}%` }} />
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      Step {b.step} di {TOTAL_STEPS} · salvata{' '}
                      {formatDistanceToNow(new Date(b.timestamp), { addSuffix: true, locale: it })}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-1.5 text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      if (window.confirm('Eliminare questa bozza? Non si può recuperare.')) onDeleteBozza(b.id);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Elimina
                  </Button>
                  <Link href="/rapportini/nuovo?riprendi=1" className={cn(buttonVariants({ size: 'sm' }), 'gap-1.5')}>
                    <FilePen className="h-3.5 w-3.5" />
                    Continua
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {inCoda.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <div>
              <h3 className="font-heading text-sm font-semibold text-foreground">In attesa di invio</h3>
              <p className="text-xs text-muted-foreground">
                Completati senza connessione: partono da soli appena torna la rete
              </p>
            </div>
            <Button size="sm" variant="outline" className="gap-1.5" disabled={!isOnline || syncing} onClick={onSync}>
              <CloudUpload className="h-3.5 w-3.5" />
              {syncing ? 'Invio…' : isOnline ? 'Invia ora' : 'Offline'}
            </Button>
          </header>
          <ul className="divide-y divide-border">
            {inCoda.map((p) => (
              <li key={p.localId} className="px-5 py-3">
                <p className="truncate text-sm font-semibold text-foreground">
                  {p.rapportino.cliente.nome} {p.rapportino.cliente.cognome}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {format(new Date(p.createdAt), 'd MMM yyyy, HH:mm', { locale: it })}
                  {p.lastError ? ` · ultimo tentativo non riuscito: ${p.lastError}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
