'use client';

import { useCallback, useEffect, useState } from 'react';
import { fetchWithAuth, parseResponseBody } from '@/lib/api-helpers';
import { ModuleCode } from '@/lib/modules';

export interface ModuleEarningsInfo {
  minMonthlyEur: number;
  maxMonthlyEur: number;
  label: string;
  rationale: string;
}

export interface ModulePricingInfo {
  monthlyPriceEur: number;
  trialDays: number;
  earningsEstimate: ModuleEarningsInfo;
}

export interface ModuleSubscriptionInfo {
  status: string | null;
  trialEndsAt: string | null;
}

export interface UserModuleStatus {
  code: ModuleCode;
  nome: string;
  descrizione: string;
  href: string;
  attivo: boolean;
  pricing?: ModulePricingInfo;
  subscription?: ModuleSubscriptionInfo | null;
}

async function fetchUserModules(): Promise<{ modules: UserModuleStatus[]; stripeEnabled: boolean }> {
  const response = await fetchWithAuth('/api/modules/me');
  const data = await parseResponseBody<{
    data?: UserModuleStatus[];
    stripeEnabled?: boolean;
    error?: string;
  }>(response);
  if (!response.ok) {
    throw new Error(data?.error || 'Errore nel caricamento dei moduli');
  }
  return { modules: data?.data || [], stripeEnabled: Boolean(data?.stripeEnabled) };
}

export function useUserModules() {
  const [modules, setModules] = useState<UserModuleStatus[]>([]);
  const [stripeEnabled, setStripeEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadModules = useCallback(
    () =>
      fetchUserModules()
        .then((result) => {
          setModules(result.modules);
          setStripeEnabled(result.stripeEnabled);
          setError(null);
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : 'Errore nel caricamento');
        })
        .finally(() => setLoading(false)),
    []
  );

  useEffect(() => {
    void loadModules();
  }, [loadModules]);

  const isModuleActive = useCallback(
    (code: ModuleCode) => modules.find((m) => m.code === code)?.attivo ?? false,
    [modules]
  );

  return { modules, loading, error, isModuleActive, stripeEnabled, reload: loadModules };
}
