'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Rapportino } from '@/types';
import { auth } from '@/lib/auth';
import { api } from '@/lib/api';
import { useAuthGuard } from '@/lib/use-auth-guard';
import { useHydrated } from '@/lib/use-hydrated';
import { useSettings } from '@/lib/useSettings';
import SidebarLayout from '@/components/SidebarLayout';
import RapportinoForm from '@/components/RapportinoForm';
import { enqueueRapportino } from '@/lib/offline-queue';
import { isNetworkFailure, registerBackgroundSync } from '@/lib/offline-sync';
import { usePWA } from '@/lib/pwa-context';

function NuovoRapportinoContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const interventoId = searchParams.get('interventoId') ?? undefined;
  const materiale = searchParams.get('materiale') ?? undefined;
  const riprendiBozza = searchParams.get('riprendi') === '1';
  const { refreshPendingCount } = usePWA();
  const hydrated = useHydrated();
  const ready = useAuthGuard('creator');
  const { settings } = useSettings(ready);

  useEffect(() => {
    if (hydrated && auth.isAuthenticated() && !auth.canCreateRapportini()) {
      toast.error('Non hai i permessi per creare rapportini');
    }
  }, [hydrated]);

  const saveOffline = async (rapportino: Rapportino, options?: { pendingImages?: File[] }) => {
    await enqueueRapportino(rapportino, {
      pendingImages: options?.pendingImages,
      interventoId,
    });
    await registerBackgroundSync();
    await refreshPendingCount();
    router.replace('/rapportini');
    return 'offline' as const;
  };

  const handleSave = async (
    rapportino: Rapportino,
    options?: { pendingImages?: File[] }
  ): Promise<'offline' | 'online'> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return saveOffline(rapportino, options);
    }

    try {
      const result = await api.createRapportino(rapportino);
      if (options?.pendingImages?.length) {
        await api.uploadRapportinoImmagini(result.id, options.pendingImages);
      }
      if (interventoId) {
        try {
          await api.completaInterventoPianificato(interventoId);
        } catch {
          // Il rapportino è stato creato; il completamento può essere fatto manualmente
        }
      }
      router.replace('/rapportini');
      return 'online';
    } catch (err: unknown) {
      if (isNetworkFailure(err)) {
        return saveOffline(rapportino, options);
      }
      throw err;
    }
  };

  const handleCancel = () => {
    router.push('/rapportini');
  };

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
      </div>
    );
  }

  return (
    <SidebarLayout
      settings={settings}
      pageTitle="Nuovo Rapportino"
      pageSubtitle={
        interventoId
          ? 'Compila il rapportino con i dati precaricati dall\'intervento pianificato'
          : 'Compila il form per creare un nuovo rapportino'
      }
      onLogout={() => { auth.logout(); router.push('/login'); }}
    >
      <RapportinoForm
        prefillInterventoId={interventoId}
        prefillMateriale={materiale}
        autoResumeDraft={riprendiBozza}
        onSave={handleSave}
        onCancel={handleCancel}
      />
    </SidebarLayout>
  );
}

export default function NuovoRapportinoPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
        </div>
      }
    >
      <NuovoRapportinoContent />
    </Suspense>
  );
}
