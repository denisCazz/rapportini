'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { CheckCircle2, FilePen, Plus } from 'lucide-react';
import { Rapportino } from '@/types';
import { auth } from '@/lib/auth';
import { api, RapportiniFilters as ApiFilters } from '@/lib/api';
import { useAuthGuard } from '@/lib/use-auth-guard';
import { useSettings } from '@/lib/useSettings';
import SidebarLayout from '@/components/SidebarLayout';
import RapportiniList from '@/components/RapportiniList';
import RapportiniFilters, { FilterValues } from '@/components/RapportiniFilters';
import ErrorBanner from '@/components/ui/ErrorBanner';
import { cn } from '@/lib/utils';
import BozzeList from '@/components/rapportino/BozzeList';
import { useBozze } from '@/lib/use-bozze';
import { usePWA } from '@/lib/pwa-context';

export default function RapportiniSearchPage() {
  const router = useRouter();
  const [rapportini, setRapportini] = useState<Rapportino[]>([]);
  const isAuthenticated = useAuthGuard();
  const { settings } = useSettings(isAuthenticated);
  const [filters, setFilters] = useState<FilterValues>({});
  const [reloadToken, setReloadToken] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<'completati' | 'bozze'>('completati');
  const [totaleCompletati, setTotaleCompletati] = useState<number | null>(null);
  const { bozze, inCoda, refresh: refreshBozze, eliminaBozza } = useBozze(isAuthenticated);
  const { isOnline, isSyncing, syncNow } = usePWA();

  // Totale reale (la lista mostra al massimo 50 risultati)
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    api
      .getRapportiniSummary()
      .then((s) => {
        if (!cancelled) setTotaleCompletati(s.total);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, reloadToken]);

  // Ricarica a ogni cambio filtri (o reload esplicito); ignora risposte superate
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    api
      .getRapportini({ ...filters, limit: 50 } as ApiFilters)
      .then((data) => {
        if (cancelled) return;
        setRapportini(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        console.error(err);
        setError(err instanceof Error ? err.message : 'Errore nel caricamento');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, filters, reloadToken]);

  const reload = () => {
    setLoading(true);
    setError(null);
    setReloadToken((t) => t + 1);
  };

  const handleFilterChange = (newFilters: FilterValues) => {
    setLoading(true);
    setError(null);
    setFilters(newFilters);
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteRapportino(id);
      toast.success('Rapportino eliminato');
      reload();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Errore nell\'eliminazione');
    }
  };

  const handleEdit = (r: Rapportino) => {
    router.push(`/rapportini/modifica/${r.id}`);
  };

  const handleLogout = () => {
    auth.logout();
    router.push('/login');
  };

  const canCreateRapportini = auth.canCreateRapportini();
  const canEditRapportini = canCreateRapportini || auth.isAdmin();

  if (!isAuthenticated) {
    return null;
  }

  return (
    <SidebarLayout
      settings={settings}
      pageTitle="Rapportini"
      pageSubtitle="Cerca e gestisci i rapportini"
      onLogout={handleLogout}
    >
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {canCreateRapportini && (
          <Link
            href="/rapportini/nuovo"
            className="group col-span-2 flex items-center gap-4 rounded-xl bg-primary p-4 text-white shadow-sm transition-colors hover:bg-primary-700 sm:col-span-1 sm:p-5"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <Plus className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-heading text-base font-bold">Nuovo rapportino</span>
              <span className="block text-xs text-white/80">Compila un nuovo intervento</span>
            </span>
          </Link>
        )}
        {([
          {
            key: 'bozze' as const,
            title: 'Bozze',
            value: bozze.length + inCoda.length,
            hint: inCoda.length > 0 ? `${inCoda.length} in attesa di invio` : 'Da completare',
            icon: FilePen,
          },
          {
            key: 'completati' as const,
            title: 'Completati',
            value: totaleCompletati ?? rapportini.length,
            hint: 'Rapportini salvati',
            icon: CheckCircle2,
          },
        ]).map((card) => {
          const active = vista === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setVista(card.key);
                if (card.key === 'bozze') void refreshBozze();
              }}
              aria-pressed={active}
              className={cn(
                'flex items-center gap-3 rounded-xl border bg-card p-4 text-left transition-colors sm:gap-4 sm:p-5',
                active ? 'border-zinc-900 ring-1 ring-zinc-900 dark:border-white dark:ring-white' : 'border-border hover:border-zinc-400'
              )}
            >
              <span
                className={cn(
                  'hidden h-11 w-11 shrink-0 items-center justify-center rounded-lg sm:flex',
                  active ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900' : 'bg-muted text-foreground'
                )}
              >
                <card.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-muted-foreground">{card.title}</span>
                <span className="block font-heading text-2xl font-bold leading-tight text-foreground">{card.value}</span>
                <span className="block truncate text-xs text-muted-foreground">{card.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {vista === 'bozze' ? (
        <BozzeList
          bozze={bozze}
          inCoda={inCoda}
          isOnline={isOnline}
          syncing={isSyncing}
          onDeleteBozza={eliminaBozza}
          onSync={() => {
            void syncNow().then(() => {
              void refreshBozze();
              reload();
            });
          }}
        />
      ) : (
        <>
          <RapportiniFilters onFilterChange={handleFilterChange} initialFilters={filters} />

          {error && <ErrorBanner message={error} onRetry={reload} />}

          <RapportiniList
            rapportini={rapportini}
            loading={loading}
            onDelete={handleDelete}
            onEdit={canEditRapportini ? handleEdit : undefined}
            settings={settings}
            showCreateAction={canCreateRapportini}
          />
        </>
      )}
    </SidebarLayout>
  );
}
