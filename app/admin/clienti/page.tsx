'use client';

import { useState, useEffect, useCallback, useMemo, Fragment } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { toast } from 'sonner';
import {
  Users,
  FileText,
  MapPin,
  Search,
  ChevronDown,
  ChevronUp,
  Download,
  Phone,
  Mail,
  Building2,
  AlertTriangle,
  CalendarClock,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { auth } from '@/lib/auth';
import { api } from '@/lib/api';
import { useAuthGuard } from '@/lib/use-auth-guard';
import { useSettings } from '@/lib/useSettings';
import SidebarLayout from '@/components/SidebarLayout';
import { Skeleton } from '@/components/ui/skeleton';
import ErrorBanner from '@/components/ui/ErrorBanner';
import RapportinoDetail from '@/components/RapportinoDetail';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  ClienteAdminEntry,
  ClientiAdminSummary,
  Rapportino,
} from '@/types';
import { exportClientiAdmin } from '@/lib/exportData';

type SortField = 'nome' | 'citta' | 'rapportini' | 'ultimoIntervento' | 'manutenzione';
type SortDirection = 'asc' | 'desc';
type FiltroManutenzione = 'tutti' | 'scadute' | 'prossime' | 'nessuna';

/** Stato della prossima manutenzione rispetto a oggi */
function statoManutenzione(data: string | null): {
  stato: 'scaduta' | 'vicina' | 'programmata' | 'nessuna';
  label: string;
  giorni: number | null;
} {
  if (!data) return { stato: 'nessuna', label: 'Non programmata', giorni: null };
  const oggi = new Date();
  oggi.setHours(12, 0, 0, 0);
  const giorni = Math.round((new Date(`${data}T12:00:00`).getTime() - oggi.getTime()) / 864e5);
  if (giorni < 0) return { stato: 'scaduta', label: `Scaduta da ${-giorni} gg`, giorni };
  if (giorni === 0) return { stato: 'vicina', label: 'Oggi', giorni };
  if (giorni <= 30) return { stato: 'vicina', label: `Tra ${giorni} gg`, giorni };
  return { stato: 'programmata', label: format(new Date(`${data}T12:00:00`), 'd MMM yyyy', { locale: it }), giorni };
}

const MANUTENZIONE_BADGE: Record<ReturnType<typeof statoManutenzione>['stato'], string> = {
  scaduta: 'bg-primary-50 text-primary-700 ring-primary-200 dark:bg-primary-900/30 dark:text-primary-300 dark:ring-primary-800',
  vicina: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:ring-amber-800',
  programmata: 'bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700',
  nessuna: 'bg-transparent text-muted-foreground ring-border',
};

export default function AdminClientiPage() {
  const router = useRouter();
  const [clienti, setClienti] = useState<ClienteAdminEntry[]>([]);
  const [summary, setSummary] = useState<ClientiAdminSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isAuthenticated = useAuthGuard('admin');
  const { settings } = useSettings(isAuthenticated);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCitta, setFilterCitta] = useState('');
  const [filterProvincia, setFilterProvincia] = useState('');
  const [expandedClient, setExpandedClient] = useState<string | null>(null);
  const [selectedRapportino, setSelectedRapportino] = useState<Rapportino | null>(null);
  const [loadingRapportino, setLoadingRapportino] = useState(false);
  const [sortField, setSortField] = useState<SortField>('rapportini');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [filtroManutenzione, setFiltroManutenzione] = useState<FiltroManutenzione>('tutti');

  const loadClienti = useCallback(
    () =>
      api
        .getClientiAdmin()
        .then((data) => {
          setClienti(data.clienti);
          setSummary(data.summary);
          setError(null);
        })
        .catch((err: unknown) => {
          console.error('Error loading clienti:', err);
          setError(err instanceof Error ? err.message : 'Errore nel caricamento dei clienti');
        })
        .finally(() => setLoading(false)),
    []
  );

  const reloadClienti = () => {
    setLoading(true);
    setError(null);
    void loadClienti();
  };

  useEffect(() => {
    if (isAuthenticated) void loadClienti();
  }, [isAuthenticated, loadClienti]);

  const handleLogout = () => {
    auth.logout();
    router.push('/login');
  };

  const handleRapportinoClick = async (rapportinoId: string) => {
    try {
      setLoadingRapportino(true);
      const rapportino = await api.getRapportino(rapportinoId);
      setSelectedRapportino(rapportino);
    } catch (err: unknown) {
      console.error('Error loading rapportino:', err);
      toast.error(err instanceof Error ? err.message : 'Errore nel caricamento del rapportino');
    } finally {
      setLoadingRapportino(false);
    }
  };

  const cittaOptions = useMemo(() => {
    const set = new Set(clienti.map((c) => c.cliente.citta).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'it'));
  }, [clienti]);

  const provinciaOptions = useMemo(() => {
    const set = new Set(clienti.map((c) => c.cliente.provincia).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'it'));
  }, [clienti]);

  const filteredClienti = useMemo(() => {
    const searchLower = searchTerm.toLowerCase();

    return clienti
      .filter((entry) => {
        const { cliente } = entry;
        const matchesSearch =
          !searchTerm ||
          cliente.nome.toLowerCase().includes(searchLower) ||
          cliente.cognome.toLowerCase().includes(searchLower) ||
          cliente.ragioneSociale.toLowerCase().includes(searchLower) ||
          cliente.citta.toLowerCase().includes(searchLower) ||
          cliente.telefono.includes(searchTerm) ||
          cliente.email.toLowerCase().includes(searchLower);

        const matchesCitta = !filterCitta || cliente.citta === filterCitta;
        const matchesProvincia = !filterProvincia || cliente.provincia === filterProvincia;
        const stato = statoManutenzione(entry.statistiche.prossimoIntervento).stato;
        const matchesManutenzione =
          filtroManutenzione === 'tutti' ||
          (filtroManutenzione === 'scadute' && stato === 'scaduta') ||
          (filtroManutenzione === 'prossime' && stato === 'vicina') ||
          (filtroManutenzione === 'nessuna' && stato === 'nessuna');

        return matchesSearch && matchesCitta && matchesProvincia && matchesManutenzione;
      })
      .sort((a, b) => {
        let cmp = 0;
        switch (sortField) {
          case 'nome':
            cmp = `${a.cliente.cognome} ${a.cliente.nome}`.localeCompare(
              `${b.cliente.cognome} ${b.cliente.nome}`,
              'it'
            );
            break;
          case 'citta':
            cmp = a.cliente.citta.localeCompare(b.cliente.citta, 'it');
            break;
          case 'rapportini':
            cmp = a.statistiche.totale - b.statistiche.totale;
            break;
          case 'ultimoIntervento': {
            const dateA = a.statistiche.ultimoIntervento || '';
            const dateB = b.statistiche.ultimoIntervento || '';
            cmp = dateA.localeCompare(dateB);
            break;
          }
          case 'manutenzione': {
            // Senza data in fondo in entrambe le direzioni
            const dateA = a.statistiche.prossimoIntervento || '9999-12-31';
            const dateB = b.statistiche.prossimoIntervento || '9999-12-31';
            cmp = dateA.localeCompare(dateB);
            break;
          }
        }
        return sortDirection === 'asc' ? cmp : -cmp;
      });
  }, [clienti, searchTerm, filterCitta, filterProvincia, filtroManutenzione, sortField, sortDirection]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'rapportini' || field === 'ultimoIntervento' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return null;
    return sortDirection === 'asc' ? (
      <ChevronUp className="inline h-4 w-4" />
    ) : (
      <ChevronDown className="inline h-4 w-4" />
    );
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <SidebarLayout
      settings={settings}
      pageTitle="Clienti"
      pageSubtitle="Anagrafica e statistiche dai rapportini compilati dagli operatori"
      onLogout={handleLogout}
      topActions={
        <div className="relative">
          <Button
            variant="outline"
            onClick={() => setShowExportMenu(!showExportMenu)}
            className="gap-2"
          >
            <Download className="h-4 w-4" />
            Esporta
          </Button>
          {showExportMenu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowExportMenu(false)} />
              <div className="saas-card absolute right-0 z-20 mt-2 w-48 overflow-hidden">
                <button
                  onClick={() => {
                    exportClientiAdmin(filteredClienti, { format: 'xlsx' });
                    setShowExportMenu(false);
                  }}
                  className="w-full px-4 py-3 text-left text-sm hover:bg-muted transition-colors"
                >
                  Esporta Excel (.xlsx)
                </button>
                <button
                  onClick={() => {
                    exportClientiAdmin(filteredClienti, { format: 'csv' });
                    setShowExportMenu(false);
                  }}
                  className="w-full border-t border-border px-4 py-3 text-left text-sm hover:bg-muted transition-colors"
                >
                  Esporta CSV
                </button>
              </div>
            </>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Riepilogo */}
        {!loading && summary && (
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {[
              {
                key: 'tutti' as const,
                label: 'Clienti',
                value: summary.totaleClienti,
                hint: `${summary.clientiConInterventoAnno} con intervento nel ${new Date().getFullYear()}`,
                icon: Users,
                tone: 'dark',
              },
              {
                key: 'scadute' as const,
                label: 'Manutenzioni scadute',
                value: summary.manutenzioniScadute,
                hint: 'Da richiamare',
                icon: AlertTriangle,
                tone: summary.manutenzioniScadute > 0 ? 'red' : 'dark',
              },
              {
                key: 'prossime' as const,
                label: 'In arrivo (30 giorni)',
                value: summary.manutenzioniProssime30,
                hint: 'Da programmare',
                icon: CalendarClock,
                tone: 'dark',
              },
              {
                key: null,
                label: 'Rapportini',
                value: summary.totaleRapportini,
                hint: `Media ${summary.mediaRapportiniPerCliente} per cliente`,
                icon: FileText,
                tone: 'dark',
              },
            ].map((k) => {
              const clickable = k.key !== null;
              const active = clickable && filtroManutenzione === k.key && k.key !== 'tutti';
              return (
                <button
                  key={k.label}
                  type="button"
                  disabled={!clickable}
                  onClick={() => clickable && setFiltroManutenzione(k.key === filtroManutenzione ? 'tutti' : k.key!)}
                  className={cn(
                    'rounded-xl border bg-card p-4 text-left transition-colors sm:p-5',
                    active ? 'border-zinc-900 ring-1 ring-zinc-900 dark:border-white dark:ring-white' : 'border-border',
                    clickable && 'hover:border-zinc-400'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-medium text-muted-foreground sm:text-sm">{k.label}</p>
                    <span
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white',
                        k.tone === 'red' ? 'bg-primary' : 'bg-zinc-900 dark:bg-white/10'
                      )}
                    >
                      <k.icon className="h-4 w-4" />
                    </span>
                  </div>
                  <p className={cn('mt-2 font-heading text-2xl font-bold sm:text-3xl', k.tone === 'red' ? 'text-primary' : 'text-foreground')}>
                    {k.value}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">{k.hint}</p>
                </button>
              );
            })}
          </div>
        )}

        {/* Filtri */}
        <div className="saas-card p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="relative md:col-span-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Cerca per nome, città, telefono..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-md border border-input bg-background py-2.5 pl-10 pr-4 text-sm focus:ring-2 focus:ring-ring"
              />
            </div>
            <select
              value={filterCitta}
              onChange={(e) => setFilterCitta(e.target.value)}
              className="rounded-md border border-input bg-background px-3 py-2.5 text-sm focus:ring-2 focus:ring-ring"
            >
              <option value="">Tutte le città</option>
              {cittaOptions.map((citta) => (
                <option key={citta} value={citta}>{citta}</option>
              ))}
            </select>
            <select
              value={filterProvincia}
              onChange={(e) => setFilterProvincia(e.target.value)}
              className="rounded-md border border-input bg-background px-3 py-2.5 text-sm focus:ring-2 focus:ring-ring"
            >
              <option value="">Tutte le province</option>
              {provinciaOptions.map((provincia) => (
                <option key={provincia} value={provincia}>{provincia}</option>
              ))}
            </select>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {(
              [
                ['tutti', 'Tutti'],
                ['scadute', 'Manutenzione scaduta'],
                ['prossime', 'In arrivo (30 gg)'],
                ['nessuna', 'Senza data'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFiltroManutenzione(key)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  filtroManutenzione === key
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
                    : 'border-border text-muted-foreground hover:text-foreground'
                )}
              >
                {label}
              </button>
            ))}
            {!loading && (
              <span className="ml-auto text-xs text-muted-foreground">
                {filteredClienti.length} di {clienti.length} clienti
              </span>
            )}
          </div>
        </div>

        {error && <ErrorBanner message={error} onRetry={reloadClienti} />}

        {loading ? (
          <div className="saas-card p-6 space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : filteredClienti.length === 0 ? (
          <div className="saas-card p-12 text-center">
            <Users className="mx-auto h-16 w-16 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold">
              {searchTerm || filterCitta || filterProvincia
                ? 'Nessun cliente trovato'
                : 'Nessun cliente registrato'}
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {searchTerm || filterCitta || filterProvincia
                ? 'Prova a modificare i filtri di ricerca'
                : 'I clienti vengono creati automaticamente quando gli operatori compilano i rapportini'}
            </p>
          </div>
        ) : (
          <div className="saas-card overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead
                    className="cursor-pointer select-none"
                    onClick={() => toggleSort('nome')}
                  >
                    Cliente {renderSortIcon('nome')}
                  </TableHead>
                  <TableHead className="hidden lg:table-cell">Contatti</TableHead>
                  <TableHead className="hidden md:table-cell">Stufa</TableHead>
                  <TableHead
                    className="cursor-pointer select-none hidden sm:table-cell"
                    onClick={() => toggleSort('rapportini')}
                  >
                    Interventi {renderSortIcon('rapportini')}
                  </TableHead>
                  <TableHead className="cursor-pointer select-none" onClick={() => toggleSort('manutenzione')}>
                    Prossima manutenzione {renderSortIcon('manutenzione')}
                  </TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredClienti.map((entry) => {
                  const isExpanded = expandedClient === entry.cliente.id;
                  return (
                    <Fragment key={entry.cliente.id}>
                      <TableRow
                        className="cursor-pointer"
                        onClick={() =>
                          setExpandedClient(isExpanded ? null : entry.cliente.id)
                        }
                      >
                        <TableCell>
                          <p className="font-medium text-foreground">
                            {entry.cliente.nome} {entry.cliente.cognome}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                            {entry.cliente.ragioneSociale ? (
                              <>
                                <Building2 className="h-3 w-3" />
                                {entry.cliente.ragioneSociale} ·{' '}
                              </>
                            ) : (
                              <MapPin className="h-3 w-3" />
                            )}
                            {entry.cliente.citta}
                            {entry.cliente.provincia ? ` (${entry.cliente.provincia})` : ''}
                          </p>
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <div className="space-y-0.5 text-sm">
                            <a
                              href={`tel:${entry.cliente.telefono.replace(/\s/g, '')}`}
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1.5 hover:text-primary"
                            >
                              <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                              {entry.cliente.telefono}
                            </a>
                            {entry.cliente.email && (
                              <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                                <Mail className="h-3.5 w-3.5" />
                                {entry.cliente.email}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {entry.statistiche.stufaAttuale ? (
                            <div className="text-sm">
                              <p className="font-medium text-foreground">
                                {[entry.statistiche.stufaAttuale.marca, entry.statistiche.stufaAttuale.modello]
                                  .filter(Boolean)
                                  .join(' ') || '—'}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {entry.statistiche.stufaAttuale.tipo === 'pellet' ? 'Pellet' : 'Legna'}
                              </p>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <p className="text-sm font-semibold text-foreground">{entry.statistiche.totale}</p>
                          <p className="text-xs text-muted-foreground">
                            {entry.statistiche.ultimoIntervento
                              ? `ultimo ${format(new Date(entry.statistiche.ultimoIntervento), 'd MMM yyyy', { locale: it })}`
                              : '—'}
                          </p>
                        </TableCell>
                        <TableCell>
                          {(() => {
                            const m = statoManutenzione(entry.statistiche.prossimoIntervento);
                            return (
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
                                  MANUTENZIONE_BADGE[m.stato]
                                )}
                              >
                                {m.stato === 'scaduta' && <AlertTriangle className="h-3 w-3" />}
                                {m.label}
                              </span>
                            );
                          })()}
                        </TableCell>
                        <TableCell>
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          )}
                        </TableCell>
                      </TableRow>

                      {isExpanded && (
                        <TableRow>
                          <TableCell colSpan={6} className="bg-muted/30 p-0">
                            <div className="p-6 space-y-6">
                              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                                <div>
                                  <h4 className="text-sm font-semibold mb-3">Anagrafica</h4>
                                  <dl className="space-y-2 text-sm">
                                    <div className="flex justify-between gap-4">
                                      <dt className="text-muted-foreground">Indirizzo</dt>
                                      <dd className="text-right">
                                        {[entry.cliente.via, entry.cliente.numeroCivico].filter(Boolean).join(' ') ||
                                          entry.cliente.indirizzo}
                                        <br />
                                        <span className="text-muted-foreground">
                                          {[entry.cliente.cap, entry.cliente.citta].filter(Boolean).join(' ')}
                                          {entry.cliente.provincia ? ` (${entry.cliente.provincia})` : ''}
                                        </span>
                                      </dd>
                                    </div>
                                    {/* Su mobile le colonne Contatti/Stufa/Interventi sono nascoste: qui restano visibili */}
                                    <div className="flex justify-between gap-4">
                                      <dt className="text-muted-foreground">Telefono</dt>
                                      <dd>
                                        <a href={`tel:${entry.cliente.telefono.replace(/\s/g, '')}`} className="font-medium text-primary hover:underline">
                                          {entry.cliente.telefono}
                                        </a>
                                      </dd>
                                    </div>
                                    {entry.cliente.email && (
                                      <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">Email</dt>
                                        <dd className="min-w-0 truncate">
                                          <a href={`mailto:${entry.cliente.email}`} className="hover:underline">
                                            {entry.cliente.email}
                                          </a>
                                        </dd>
                                      </div>
                                    )}
                                    {entry.statistiche.stufaAttuale && (
                                      <div className="flex justify-between gap-4 md:hidden">
                                        <dt className="text-muted-foreground">Stufa</dt>
                                        <dd className="text-right">
                                          {[entry.statistiche.stufaAttuale.marca, entry.statistiche.stufaAttuale.modello].filter(Boolean).join(' ')}
                                          {' · '}
                                          {entry.statistiche.stufaAttuale.tipo === 'pellet' ? 'Pellet' : 'Legna'}
                                        </dd>
                                      </div>
                                    )}
                                    <div className="flex justify-between gap-4 sm:hidden">
                                      <dt className="text-muted-foreground">Interventi</dt>
                                      <dd>{entry.statistiche.totale}</dd>
                                    </div>
                                    {entry.cliente.partitaIva && (
                                      <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">P. IVA</dt>
                                        <dd>{entry.cliente.partitaIva}</dd>
                                      </div>
                                    )}
                                    {entry.cliente.codiceFiscale && (
                                      <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">Cod. Fiscale</dt>
                                        <dd>{entry.cliente.codiceFiscale}</dd>
                                      </div>
                                    )}
                                    {entry.statistiche.primoIntervento && (
                                      <div className="flex justify-between gap-4">
                                        <dt className="text-muted-foreground">Primo intervento</dt>
                                        <dd>
                                          {format(
                                            new Date(entry.statistiche.primoIntervento),
                                            'dd MMMM yyyy',
                                            { locale: it }
                                          )}
                                        </dd>
                                      </div>
                                    )}
                                  </dl>
                                </div>

                                <div>
                                  <h4 className="text-sm font-semibold mb-3">Operatori</h4>
                                  {entry.operatori.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">Nessun operatore</p>
                                  ) : (
                                    <div className="space-y-2">
                                      {entry.operatori.map((op) => (
                                        <div
                                          key={op.id}
                                          className="flex items-center justify-between text-sm"
                                        >
                                          <span>{op.nome} {op.cognome}</span>
                                          <Badge variant="secondary">{op.count} rapportini</Badge>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                <div>
                                  <h4 className="text-sm font-semibold mb-3">Tipi di intervento</h4>
                                  {Object.keys(entry.statistiche.tipiIntervento).length === 0 ? (
                                    <p className="text-sm text-muted-foreground">Nessun dato</p>
                                  ) : (
                                    <div className="space-y-2">
                                      {Object.entries(entry.statistiche.tipiIntervento).map(
                                        ([tipo, count]) => (
                                          <div
                                            key={tipo}
                                            className="flex items-center justify-between text-sm"
                                          >
                                            <span className="text-muted-foreground">{tipo}</span>
                                            <Badge variant="outline">{count}</Badge>
                                          </div>
                                        )
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div>
                                <h4 className="text-sm font-semibold mb-3">
                                  Storico rapportini ({entry.rapportini.length})
                                </h4>
                                <div className="space-y-2 max-h-64 overflow-y-auto">
                                  {entry.rapportini.map((rapportino) => (
                                    <button
                                      key={rapportino.id}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleRapportinoClick(rapportino.id);
                                      }}
                                      className="flex w-full items-center justify-between rounded-lg border border-border bg-card p-3 text-left text-sm hover:bg-muted transition-colors"
                                    >
                                      <div className="flex flex-wrap items-center gap-2">
                                        <Badge
                                          variant="outline"
                                          className={
                                            rapportino.tipoStufa === 'pellet'
                                              ? 'text-primary-600 border-primary-200'
                                              : 'text-zinc-700 border-zinc-200'
                                          }
                                        >
                                          {rapportino.tipoStufa === 'pellet' ? 'Pellet' : 'Legno'}
                                        </Badge>
                                        <span className="font-medium">
                                          {format(
                                            new Date(rapportino.dataIntervento),
                                            'dd/MM/yyyy',
                                            { locale: it }
                                          )}
                                        </span>
                                        <span className="text-muted-foreground">
                                          {rapportino.tipoIntervento}
                                        </span>
                                        <span className="text-muted-foreground">
                                          {rapportino.marca} {rapportino.modello}
                                        </span>
                                      </div>
                                      <span className="text-xs text-muted-foreground shrink-0 ml-2">
                                        {rapportino.operatore.nome} {rapportino.operatore.cognome}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {selectedRapportino && (
        <RapportinoDetail
          rapportino={selectedRapportino}
          settings={settings}
          onClose={() => setSelectedRapportino(null)}
        />
      )}

      {loadingRapportino && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="flex flex-col items-center gap-4 rounded-lg bg-card p-6">
            <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" />
            <p>Caricamento dettagli...</p>
          </div>
        </div>
      )}
    </SidebarLayout>
  );
}
