'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useSyncExternalStore,
  ReactNode,
} from 'react';
import { toast } from 'sonner';
import { countPendingRapportini } from '@/lib/offline-queue';
import { registerBackgroundSync, syncPendingRapportini } from '@/lib/offline-sync';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(display-mode: standalone)').matches) return true;
  return (window.navigator as { standalone?: boolean }).standalone === true;
}

const noopSubscribe = () => () => {};

function subscribeOnline(onChange: () => void): () => void {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

function subscribeDisplayMode(onChange: () => void): () => void {
  const query = window.matchMedia('(display-mode: standalone)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

interface PWAContextType {
  canInstall: boolean;
  showIosInstallHint: boolean;
  isInstalled: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
  install: () => Promise<void>;
  refreshPendingCount: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const PWAContext = createContext<PWAContextType>({
  canInstall: false,
  showIosInstallHint: false,
  isInstalled: false,
  isOnline: true,
  pendingSyncCount: 0,
  isSyncing: false,
  install: async () => {},
  refreshPendingCount: async () => {},
  syncNow: async () => {},
});

export function PWAProvider({ children }: { children: ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  // Stato del browser letto con useSyncExternalStore: niente setState negli effect
  const isOnline = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const isStandalone = useSyncExternalStore(subscribeDisplayMode, isStandaloneMode, () => false);
  const isIos = useSyncExternalStore(noopSubscribe, isIosDevice, () => false);
  const [installedEvent, setInstalledEvent] = useState(false);
  const isInstalled = isStandalone || installedEvent;
  const showIosInstallHint = isIos && !isInstalled;
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const refreshPendingCount = useCallback(
    () =>
      countPendingRapportini()
        .then(setPendingSyncCount)
        .catch(() => setPendingSyncCount(0)),
    []
  );

  const isSyncingRef = useRef(false);

  const syncNow = useCallback(async (options?: { silent?: boolean }) => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    setIsSyncing(true);
    try {
      const result = await syncPendingRapportini();
      await refreshPendingCount();
      if (!options?.silent) {
        if (result.synced > 0) {
          toast.success(
            result.synced === 1
              ? '1 rapportino sincronizzato'
              : `${result.synced} rapportini sincronizzati`
          );
        }
        if (result.failed > 0) {
          toast.error('Alcuni rapportini non sono stati sincronizzati');
        }
      }
    } catch (error) {
      if (!options?.silent && error instanceof Error && /autenticat/i.test(error.message)) {
        toast.error('Accedi per sincronizzare i rapportini in coda');
      }
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  }, [refreshPendingCount]);

  const syncNowRef = useRef(syncNow);
  useEffect(() => {
    syncNowRef.current = syncNow;
  }, [syncNow]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstalledEvent(true);
      setDeferredPrompt(null);
    };

    const handleOnline = () => {
      void syncNowRef.current({ silent: true });
      void registerBackgroundSync();
    };

    const handleServiceWorkerMessage = (event: MessageEvent) => {
      if (event.data?.type === 'SYNC_OFFLINE_RAPPORTINI') {
        void syncNowRef.current({ silent: true });
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    navigator.serviceWorker?.addEventListener('message', handleServiceWorkerMessage);

    void refreshPendingCount();
    if (navigator.onLine) {
      void syncNowRef.current({ silent: true });
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      navigator.serviceWorker?.removeEventListener('message', handleServiceWorkerMessage);
    };
  }, [refreshPendingCount]);

  const install = useCallback(async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  }, [deferredPrompt]);

  return (
    <PWAContext.Provider
      value={{
        canInstall: !!deferredPrompt && !isInstalled,
        showIosInstallHint,
        isInstalled,
        isOnline,
        pendingSyncCount,
        isSyncing,
        install,
        refreshPendingCount,
        syncNow,
      }}
    >
      {children}
    </PWAContext.Provider>
  );
}

export function usePWA() {
  return useContext(PWAContext);
}
