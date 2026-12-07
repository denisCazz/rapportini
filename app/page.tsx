'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  FileText,
  Phone,
  Plus,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Rapportino } from '@/types';
import { useAuthGuard } from '@/lib/use-auth-guard';
import { useSettings } from '@/lib/useSettings';
import { auth } from '@/lib/auth';
import { api, type RapportiniSummary } from '@/lib/api';
import RapportiniList from '@/components/RapportiniList';
import SidebarLayout from '@/components/SidebarLayout';
import { Skeleton } from '@/components/ui/skeleton';
import ErrorBanner from '@/components/ui/ErrorBanner';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CHART_PALETTE, ChartTooltip } from '@/components/charts/chartTheme';

const RECENT_LIMIT = 8;

const EMPTY_SUMMARY: RapportiniSummary = {
  total: 0,
  pellet: 0,
  legno: 0,
  thisMonth: 0,
  clienti: 0,
  monthly: [],
  scadenze: { prossime30: 0, scadute: 0, elenco: [] },
};

const cardClass = 'rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]';

function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = false,
}: {
  label: string;
  value: number;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: boolean;
}) {
  return (
    <div className={cn(cardClass, 'p-4 sm:p-5')}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
        <span
          className={cn(
            'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9',
            accent ? 'bg-primary text-white' : 'bg-zinc-900 text-white dark:bg-white/10'
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:mt-3 sm:text-3xl">{value}</p>
      {hint && <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground sm:text-xs">{hint}</p>}
    </div>
  );
}

function SharePill({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const share = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="flex items-center gap-2 font-medium text-foreground">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
          {label}
        </span>
        <span className="tabular-nums text-muted-foreground">
          <span className="font-semibold text-foreground">{value}</span> · {share}%
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full" style={{ width: `${share}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const [rapportini, setRapportini] = useState<Rapportino[]>([]);
  const [summary, setSummary] = useState<RapportiniSummary>(EMPTY_SUMMARY);
  const isAuthenticated = useAuthGuard();
  const { settings } = useSettings(isAuthenticated);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRapportini = useCallback(
    () =>
      Promise.all([api.getRapportini({ limit: RECENT_LIMIT }), api.getRapportiniSummary()])
        .then(([data, kpiData]) => {
          setRapportini(data);
          setSummary({ ...EMPTY_SUMMARY, ...kpiData });
          setError(null);
        })
        .catch((err: unknown) => {
          console.error('Error loading rapportini:', err);
          setError(err instanceof Error ? err.message : 'Errore nel caricamento dei rapportini');
        })
        .finally(() => setLoading(false)),
    []
  );

  const reloadRapportini = () => {
    setLoading(true);
    setError(null);
    void loadRapportini();
  };

  useEffect(() => {
    if (isAuthenticated) void loadRapportini();
  }, [isAuthenticated, loadRapportini]);

  const handleDeleteRapportino = async (id: string) => {
    try {
      await api.deleteRapportino(id);
      toast.success('Rapportino eliminato');
      void loadRapportini();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Errore nell'eliminazione del rapportino");
    }
  };

  const handleExportPDFs = async () => {
    if (rapportini.length === 0) {
      toast.error('Nessun rapportino da esportare');
      return;
    }
    try {
      const { exportAllPDFs } = await import('@/lib/pdfGenerator');
      const allRapportini = await api.getRapportini();
      await exportAllPDFs(allRapportini, settings);
      toast.success('Esportazione completata');
    } catch (error: unknown) {
      console.error('Error exporting PDFs:', error);
      toast.error(error instanceof Error ? error.message : "Errore durante l'esportazione dei PDF");
    }
  };

  const handleLogout = async () => {
    await auth.logout();
    router.push('/login');
  };

  const trend = useMemo(
    () =>
      summary.monthly.map((m) => ({
        ...m,
        label: format(new Date(`${m.month}-01T12:00:00`), 'MMM', { locale: it }),
      })),
    [summary.monthly]
  );

  if (!isAuthenticated) {
    return null;
  }

  const user = auth.getUser();
  const canCreateRapportini = auth.canCreateRapportini();
  const canEditRapportini = canCreateRapportini || auth.isAdmin();
  const today = format(new Date(), "EEEE d MMMM", { locale: it });

  return (
    <SidebarLayout settings={settings} pageTitle="Dashboard" onLogout={handleLogout} onExportPDF={handleExportPDFs}>
      {error && <ErrorBanner message={error} onRetry={reloadRapportini} />}

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm capitalize text-muted-foreground">{today}</p>
          <h2 className="mt-1 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Ciao{user?.nome ? `, ${user.nome}` : ''}
          </h2>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Link href="/rapportini" className={cn(buttonVariants({ variant: 'outline' }), 'justify-center gap-2')}>
            <FileText className="h-4 w-4" />
            Tutti i rapportini
          </Link>
          {canCreateRapportini && (
            <Link href="/rapportini/nuovo" className={cn(buttonVariants({ variant: 'default' }), 'justify-center gap-2')}>
              <Plus className="h-4 w-4" />
              Nuovo rapportino
            </Link>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-[118px] rounded-xl" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-[300px] rounded-xl lg:col-span-2" />
            <Skeleton className="h-[300px] rounded-xl" />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <KpiCard label="Rapportini totali" value={summary.total} hint="Da sempre" icon={FileText} accent />
            <KpiCard
              label="Questo mese"
              value={summary.thisMonth}
              hint={format(new Date(), 'MMMM yyyy', { locale: it })}
              icon={CalendarDays}
            />
            <KpiCard label="Clienti seguiti" value={summary.clienti} hint="Con almeno un intervento" icon={Users} />
            <KpiCard
              label="Manutenzioni in arrivo"
              value={summary.scadenze.prossime30}
              hint={
                summary.scadenze.scadute > 0
                  ? `Prossimi 30 giorni · ${summary.scadenze.scadute} scadute`
                  : 'Prossimi 30 giorni'
              }
              icon={CalendarClock}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <section className={cn(cardClass, 'p-5 lg:col-span-2')}>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="font-heading text-base font-semibold text-foreground">Interventi per mese</h3>
                  <p className="text-xs text-muted-foreground">Ultimi 6 mesi</p>
                </div>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: CHART_PALETTE.pellet }} />
                    Pellet
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: CHART_PALETTE.legno }} />
                    Legna
                  </span>
                </div>
              </div>
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trend} barCategoryGap="30%">
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      width={28}
                      tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                    />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--muted)' }} />
                    <Bar dataKey="pellet" name="Pellet" stackId="a" fill={CHART_PALETTE.pellet} />
                    <Bar dataKey="legno" name="Legna" stackId="a" fill={CHART_PALETTE.legno} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className={cn(cardClass, 'flex flex-col p-5')}>
              <h3 className="font-heading text-base font-semibold text-foreground">Tipologia stufe</h3>
              <p className="text-xs text-muted-foreground">Su {summary.total} rapportini</p>
              <div className="mt-6 space-y-5">
                <SharePill label="Pellet" value={summary.pellet} total={summary.total} color={CHART_PALETTE.pellet} />
                <SharePill label="Legna" value={summary.legno} total={summary.total} color={CHART_PALETTE.legno} />
              </div>
              <div className="mt-auto pt-6">
                <Link
                  href="/rapportini"
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                >
                  Filtra i rapportini
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </section>
          </div>

          <section className={cn(cardClass, 'p-5')}>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-heading text-base font-semibold text-foreground">Prossime manutenzioni</h3>
                <p className="text-xs text-muted-foreground">Prossimo intervento previsto entro 30 giorni</p>
              </div>
            </div>
            {summary.scadenze.elenco.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nessuna manutenzione nei prossimi 30 giorni</p>
            ) : (
              <ul className="divide-y divide-border">
                {summary.scadenze.elenco.map((s) => (
                  <li key={s.id} className="flex items-center gap-4 py-3">
                    <div className="flex w-14 shrink-0 flex-col items-center rounded-lg bg-muted py-1.5">
                      <span className="text-[11px] font-medium uppercase text-muted-foreground">
                        {s.data ? format(new Date(`${s.data}T12:00:00`), 'MMM', { locale: it }) : '—'}
                      </span>
                      <span className="font-heading text-lg font-bold leading-none text-foreground">
                        {s.data ? format(new Date(`${s.data}T12:00:00`), 'd') : ''}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{s.cliente}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[s.citta, s.stufa].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    {s.telefono && (
                      <a
                        href={`tel:${s.telefono.replace(/\s/g, '')}`}
                        className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'shrink-0 gap-1.5')}
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Chiama</span>
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={cn(cardClass, 'overflow-hidden')}>
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h3 className="font-heading text-base font-semibold text-foreground">Ultimi rapportini</h3>
                <p className="text-xs text-muted-foreground">Gli ultimi {Math.min(rapportini.length, RECENT_LIMIT)} registrati</p>
              </div>
              <Link href="/rapportini" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                Vedi tutti
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <RapportiniList
              rapportini={rapportini}
              onDelete={handleDeleteRapportino}
              onEdit={canEditRapportini ? (r) => router.push(`/rapportini/modifica/${r.id}`) : undefined}
              settings={settings}
              showCreateAction={canCreateRapportini}
              compact
            />
          </section>
        </div>
      )}
    </SidebarLayout>
  );
}
