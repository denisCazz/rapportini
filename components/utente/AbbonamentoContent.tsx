'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import SidebarLayout from '@/components/SidebarLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import PageLoader from '@/components/ui/PageLoader';
import ErrorBanner from '@/components/ui/ErrorBanner';
import { fetchWithAuth, parseResponseBody } from '@/lib/api-helpers';
import { useSettings } from '@/lib/useSettings';
import { CreditCard, Package } from 'lucide-react';
import { MODULE_TRIAL_DAYS } from '@/lib/module-pricing';

interface BillingSummary {
  hasBundle: boolean;
  bundleStatus: string | null;
  bundleTrialEndsAt: string | null;
  stripeCustomerId: string | null;
  modules: Array<{
    code: string;
    nome: string;
    attivo: boolean;
    subscriptionStatus: string | null;
    trialEndsAt: string | null;
  }>;
}

async function fetchBillingSummary(): Promise<{ summary: BillingSummary | null; stripeEnabled: boolean }> {
  const res = await fetchWithAuth('/api/billing/portal');
  const data = await parseResponseBody<{
    data?: BillingSummary;
    stripeEnabled?: boolean;
    error?: string;
  }>(res);
  if (!res.ok) throw new Error(data?.error || 'Errore caricamento');
  return { summary: data?.data ?? null, stripeEnabled: Boolean(data?.stripeEnabled) };
}

export default function AbbonamentoContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { settings } = useSettings();
  const checkoutHandledRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [confirmingCheckout, setConfirmingCheckout] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [stripeEnabled, setStripeEnabled] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);

  const load = useCallback(
    () =>
      fetchBillingSummary()
        .then((result) => {
          setSummary(result.summary);
          setStripeEnabled(result.stripeEnabled);
          setError(null);
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : 'Errore');
        })
        .finally(() => setLoading(false)),
    []
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const checkout = searchParams.get('checkout');
    if (checkout !== 'success' || checkoutHandledRef.current) return;

    checkoutHandledRef.current = true;
    const sessionId = searchParams.get('session_id');

    const finalize = async () => {
      setConfirmingCheckout(true);
      try {
        const res = await fetchWithAuth('/api/modules/checkout/confirm', {
          method: 'POST',
          body: JSON.stringify(sessionId ? { session_id: sessionId } : {}),
        });
        if (!res.ok) {
          const data = await parseResponseBody<{ error?: string }>(res);
          toast.error(data?.error || 'Conferma pagamento fallita');
          router.replace('/utente/abbonamento');
          return;
        }
        toast.success(`Abbonamento attivato! Hai ${MODULE_TRIAL_DAYS} giorni di prova gratuita.`);
        router.replace('/utente/abbonamento');
        await load();
      } catch {
        toast.error('Errore conferma pagamento');
        router.replace('/utente/abbonamento');
      } finally {
        setConfirmingCheckout(false);
      }
    };
    void finalize();
  }, [searchParams, load, router]);

  const openPortal = async () => {
    setPortalLoading(true);
    try {
      const res = await fetchWithAuth('/api/billing/portal', {
        method: 'POST',
        body: JSON.stringify({ returnPath: '/utente/abbonamento' }),
      });
      const data = await parseResponseBody<{ data?: { url: string }; error?: string }>(res);
      if (!res.ok || !data?.data?.url) {
        throw new Error(data?.error || 'Portale non disponibile');
      }
      window.location.href = data.data.url;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Errore portale');
    } finally {
      setPortalLoading(false);
    }
  };

  return (
    <SidebarLayout settings={settings} pageTitle="Abbonamento" pageSubtitle="Moduli e fatturazione">
      {loading || confirmingCheckout ? (
        <PageLoader />
      ) : error ? (
        <ErrorBanner message={error} onRetry={load} />
      ) : (
        <div className="mx-auto max-w-3xl space-y-6">
          {summary?.hasBundle && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Package className="h-5 w-5" aria-hidden />
                  Bundle tutti i moduli
                </CardTitle>
                <CardDescription>Stato abbonamento completo</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Badge variant={summary.bundleStatus === 'active' || summary.bundleStatus === 'trialing' ? 'default' : 'secondary'}>
                  {summary.bundleStatus || '—'}
                </Badge>
                {summary.bundleTrialEndsAt && (
                  <p className="text-sm text-muted-foreground">
                    Fine prova: {new Date(summary.bundleTrialEndsAt).toLocaleDateString('it-IT')}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Moduli</CardTitle>
              <CardDescription>Stato attivazione per modulo</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {summary?.modules.length ? (
                summary.modules.map((m) => (
                  <div key={m.code} className="flex items-center justify-between rounded-md border p-3">
                    <div>
                      <p className="font-medium">{m.nome}</p>
                      {m.trialEndsAt && (
                        <p className="text-xs text-muted-foreground">
                          Prova fino al {new Date(m.trialEndsAt).toLocaleDateString('it-IT')}
                        </p>
                      )}
                    </div>
                    <Badge variant={m.attivo ? 'default' : 'outline'}>
                      {m.attivo ? m.subscriptionStatus || 'attivo' : 'non attivo'}
                    </Badge>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">Nessun modulo sottoscritto.</p>
              )}
            </CardContent>
          </Card>

          {stripeEnabled && summary?.stripeCustomerId && (
            <Button className="gap-2" onClick={openPortal} disabled={portalLoading}>
              <CreditCard className="h-4 w-4" aria-hidden />
              {portalLoading ? 'Apertura portale...' : 'Gestisci abbonamento e fatture'}
            </Button>
          )}
        </div>
      )}
    </SidebarLayout>
  );
}
