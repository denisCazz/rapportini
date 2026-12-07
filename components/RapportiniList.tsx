'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Rapportino, RapportinoImmagine, AziendaSettings } from '@/types';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import RapportinoDetail from './RapportinoDetail';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import EmptyState from '@/components/ui/EmptyState';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { CalendarDays, Camera, ChevronDown, ExternalLink, Flame, MapPin, UserRound } from 'lucide-react';

interface RapportiniListProps {
  rapportini: Rapportino[];
  loading?: boolean;
  onDelete: (id: string) => void;
  onEdit?: (rapportino: Rapportino) => void;
  settings: AziendaSettings;
  showCreateAction?: boolean;
  /** Dentro un'altra card (es. dashboard): niente titolo, filtri e riquadro proprio */
  compact?: boolean;
}

export default function RapportiniList({
  rapportini,
  loading = false,
  onDelete,
  onEdit,
  settings,
  showCreateAction = false,
  compact = false,
}: RapportiniListProps) {
  const [selectedRapportino, setSelectedRapportino] = useState<Rapportino | null>(null);
  const [filter, setFilter] = useState<'all' | 'pellet' | 'legno'>('all');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [immaginiByRapportino, setImmaginiByRapportino] = useState<Record<string, RapportinoImmagine[]>>({});
  const [loadingImmagini, setLoadingImmagini] = useState<Set<string>>(new Set());

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        if (!immaginiByRapportino[id]) {
          setLoadingImmagini((loading) => new Set(loading).add(id));
          api
            .getRapportinoImmagini(id)
            .then((imgs) => {
              setImmaginiByRapportino((current) => ({ ...current, [id]: imgs }));
            })
            .catch(() => {
              setImmaginiByRapportino((current) => ({ ...current, [id]: [] }));
            })
            .finally(() => {
              setLoadingImmagini((loading) => {
                const nextLoading = new Set(loading);
                nextLoading.delete(id);
                return nextLoading;
              });
            });
        }
      }
      return next;
    });
  };

  const filteredRapportini = rapportini.filter((r) => {
    if (filter === 'all') return true;
    return r.intervento.tipoStufa === filter;
  });

  const handleDeleteConfirm = () => {
    if (deleteTargetId) {
      onDelete(deleteTargetId);
      setDeleteTargetId(null);
    }
  };

  if (loading && rapportini.length === 0) {
    return (
      <div className="saas-card p-6">
        <div className="mb-4 space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Intervento</TableHead>
              <TableHead className="text-right">Azioni</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 6 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <Skeleton className="h-4 w-24" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-40" />
                </TableCell>
                <TableCell>
                  <Skeleton className="h-4 w-56" />
                </TableCell>
                <TableCell className="text-right">
                  <Skeleton className="ml-auto h-8 w-24" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  if (!loading && rapportini.length === 0) {
    return (
      <EmptyState
        title="Nessun rapportino presente"
        description="Crea il tuo primo rapportino per iniziare"
        action={
          showCreateAction ? (
            <Link href="/rapportini/nuovo">
              <Button size="lg">
                Nuovo rapportino
              </Button>
            </Link>
          ) : undefined
        }
      />
    );
  }

  return (
    <>
      <div
        className={cn(
          compact ? 'p-4 sm:p-5' : 'saas-card mb-6 p-4 sm:p-6',
          'transition-opacity',
          loading && rapportini.length > 0 && 'pointer-events-none opacity-60'
        )}
      >
        <div className={cn('mb-4 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center', compact && 'hidden')}>
          <div className="min-w-0">
            <h2 className="mb-0.5 font-heading text-lg font-bold text-foreground">
              Rapportini
            </h2>
            <p className="text-sm text-muted-foreground">
              {rapportini.length} {rapportini.length === 1 ? 'rapportino' : 'rapportini'} totali
              {filter !== 'all' && ` • ${filteredRapportini.length} ${filter === 'pellet' ? 'pellet' : 'legna'}`}
            </p>
          </div>
          <div className="flex w-full flex-wrap gap-1 rounded-md border border-border bg-muted p-1 sm:w-auto">
            <button
              onClick={() => setFilter('all')}
              className={`flex-1 rounded px-3 py-1.5 text-sm font-medium transition-colors sm:flex-none ${
                filter === 'all'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Tutti
            </button>
            <button
              onClick={() => setFilter('pellet')}
              className={`flex-1 rounded px-3 py-1.5 text-sm font-medium transition-colors sm:flex-none ${
                filter === 'pellet'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Pellet
            </button>
            <button
              onClick={() => setFilter('legno')}
              className={`flex-1 rounded px-3 py-1.5 text-sm font-medium transition-colors sm:flex-none ${
                filter === 'legno'
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Legna
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {filteredRapportini.length === 0 ? (
            <div className="rounded-md border border-dashed border-border py-12 text-center">
              <p className="text-sm text-muted-foreground">Nessun rapportino trovato con i filtri selezionati</p>
            </div>
          ) : (
            filteredRapportini.map((rapportino) => {
              const isExpanded = expandedIds.has(rapportino.id);
              const immaginiCount = rapportino.immaginiCount ?? immaginiByRapportino[rapportino.id]?.length ?? 0;
              const immagini = immaginiByRapportino[rapportino.id] ?? [];
              const immaginiLoading = loadingImmagini.has(rapportino.id);

              return (
                <div
                  key={rapportino.id}
                  className="relative overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-primary/40"
                >
                  <div
                    className={`absolute top-0 left-0 h-full w-1 ${rapportino.intervento.tipoStufa === 'pellet' ? 'bg-primary-500' : 'bg-zinc-600'}`}
                  />
                  <div className="relative pl-5 sm:pl-6">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(rapportino.id)}
                      aria-expanded={isExpanded}
                      className="flex w-full items-start gap-3 p-4 text-left sm:p-5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <h3 className="break-words text-base font-semibold text-foreground">
                            {rapportino.cliente.nome} {rapportino.cliente.cognome}
                          </h3>
                          <span
                            className={`inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                              rapportino.intervento.tipoStufa === 'pellet'
                                ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                                : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}
                          >
                            {rapportino.intervento.tipoStufa === 'pellet' ? 'Pellet' : 'Legna'}
                          </span>
                          <span className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {rapportino.intervento.tipoIntervento}
                          </span>
                        </div>
                        {rapportino.cliente.ragioneSociale && (
                          <p className="truncate text-sm text-muted-foreground">{rapportino.cliente.ragioneSociale}</p>
                        )}
                        <dl className="mt-2 grid grid-cols-1 gap-x-5 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            <dt className="sr-only">Data</dt>
                            <dd className="truncate">
                              {format(new Date(rapportino.intervento.data), 'd MMM yyyy', { locale: it })} · {rapportino.intervento.ora.slice(0, 5)}
                            </dd>
                          </div>
                          <div className="flex min-w-0 items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            <dt className="sr-only">Località</dt>
                            <dd className="truncate">{rapportino.cliente.citta || '—'}</dd>
                          </div>
                          <div className="flex min-w-0 items-center gap-1.5">
                            <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            <dt className="sr-only">Stufa</dt>
                            <dd className="truncate">
                              {[rapportino.intervento.marca, rapportino.intervento.modello].filter(Boolean).join(' ') || '—'}
                            </dd>
                          </div>
                          <div className="flex min-w-0 items-center gap-1.5">
                            <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            <dt className="sr-only">Tecnico</dt>
                            <dd className="truncate">
                              {rapportino.operatore.nome} {rapportino.operatore.cognome}
                              {immaginiCount > 0 && (
                                <span className="ml-2 inline-flex items-center gap-1">
                                  <Camera className="h-3.5 w-3.5" aria-hidden />
                                  {immaginiCount}
                                </span>
                              )}
                            </dd>
                          </div>
                        </dl>
                      </div>
                      <ChevronDown
                        className={cn(
                          'mt-1 h-5 w-5 shrink-0 text-muted-foreground transition-transform',
                          isExpanded && 'rotate-180'
                        )}
                        aria-hidden
                      />
                    </button>

                    {isExpanded && (
                      <div className="space-y-4 border-t border-border px-4 pb-4 sm:px-5 sm:pb-5">
                        <div className="flex flex-col gap-3 pt-4 text-sm font-medium text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-5">
                          <span className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2">
                            <svg className="h-4 w-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            </svg>
                            <span className="truncate break-words">
                              {rapportino.cliente.indirizzo}, {rapportino.cliente.citta}
                            </span>
                          </span>
                          <span className="flex items-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2">
                            <svg className="h-4 w-4 shrink-0 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                            </svg>
                            <a
                              href={`tel:${rapportino.cliente.telefono}`}
                              className="transition-colors hover:text-primary"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {rapportino.cliente.telefono}
                            </a>
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2 sm:gap-3">
                          <span className="rounded-xl border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">
                            {rapportino.intervento.tipoIntervento}
                          </span>
                          <span className="rounded-xl border border-border bg-muted/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                            {rapportino.intervento.marca} {rapportino.intervento.modello}
                          </span>
                          <span className="rounded-xl border border-border bg-muted/40 px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                            Op: {rapportino.operatore.nome} {rapportino.operatore.cognome}
                          </span>
                        </div>
                        {(immaginiCount > 0 || immaginiLoading) && (
                          <div className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-sm">
                            <p className="mb-2 flex items-center gap-2 font-medium text-foreground">
                              <Camera className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                              Foto intervento
                            </p>
                            {immaginiLoading ? (
                              <p className="text-xs text-muted-foreground">Caricamento foto...</p>
                            ) : immagini.length > 0 ? (
                              <ul className="space-y-1">
                                {immagini.map((img, index) => (
                                  <li key={img.id}>
                                    <a
                                      href={img.url || `/api/rapportini/${rapportino.id}/immagini/${img.id}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                      {img.caption?.trim() || `Foto ${index + 1}`}
                                    </a>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                {immaginiCount} {immaginiCount === 1 ? 'foto disponibile' : 'foto disponibili'} — apri Visualizza per la galleria
                              </p>
                            )}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2 border-t border-border pt-4 sm:gap-3">
                          <Button
                            onClick={() => setSelectedRapportino(rapportino)}
                            className="min-w-[110px] flex-1 sm:flex-none"
                          >
                            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                            Visualizza
                          </Button>
                          {onEdit && (
                            <Button
                              variant="outline"
                              onClick={() => {
                                onEdit(rapportino);
                                setSelectedRapportino(null);
                              }}
                              className="min-w-[110px] flex-1 sm:flex-none"
                            >
                              <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                              Modifica
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            onClick={() => setDeleteTargetId(rapportino.id)}
                            className="min-w-[110px] flex-1 text-destructive hover:text-destructive sm:flex-none"
                            aria-label={`Elimina rapportino di ${rapportino.cliente.nome} ${rapportino.cliente.cognome}`}
                          >
                            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            Elimina
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {selectedRapportino && (
        <RapportinoDetail
          rapportino={selectedRapportino}
          settings={settings}
          onClose={() => setSelectedRapportino(null)}
          onEdit={onEdit ? () => { onEdit(selectedRapportino); setSelectedRapportino(null); } : undefined}
        />
      )}

      <ConfirmDialog
        open={deleteTargetId !== null}
        onOpenChange={(open) => !open && setDeleteTargetId(null)}
        title="Elimina rapportino"
        description="Sei sicuro di voler eliminare questo rapportino? L'operazione non può essere annullata."
        confirmLabel="Elimina"
        variant="destructive"
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
}
