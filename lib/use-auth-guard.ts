'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { auth } from '@/lib/auth';
import { useHydrated } from '@/lib/use-hydrated';

export type AuthGuardLevel = 'user' | 'admin' | 'platformAdmin' | 'catAdmin' | 'creator' | 'modulesAdmin' | 'editor';

type GuardStatus = 'pending' | 'anonymous' | 'forbidden' | 'ok';

function hasAccess(level: AuthGuardLevel): boolean {
  switch (level) {
    case 'admin':
      return auth.isAdmin();
    case 'platformAdmin':
      return auth.isPlatformAdmin();
    case 'catAdmin':
      return auth.isCatAdmin();
    case 'creator':
      return auth.canCreateRapportini();
    case 'modulesAdmin':
      return auth.canManageModulesAdmin();
    case 'editor':
      return auth.canCreateRapportini() || auth.isAdmin();
    default:
      return true;
  }
}

/**
 * Protegge una pagina client: legge la sessione da localStorage dopo l'hydration
 * e reindirizza a /login (non autenticato) o a `forbiddenRedirect` (ruolo insufficiente).
 *
 * Restituisce `true` solo quando la pagina può caricare i dati e rendersi.
 * Il controllo vero dei permessi resta lato server (proxy + API).
 */
export function useAuthGuard(
  level: AuthGuardLevel = 'user',
  forbiddenRedirect = '/'
): boolean {
  const hydrated = useHydrated();
  const router = useRouter();

  let status: GuardStatus = 'pending';
  if (hydrated) {
    if (!auth.isAuthenticated()) status = 'anonymous';
    else status = hasAccess(level) ? 'ok' : 'forbidden';
  }

  useEffect(() => {
    if (status === 'anonymous') router.push('/login');
    else if (status === 'forbidden') router.push(forbiddenRedirect);
  }, [status, router, forbiddenRedirect]);

  return status === 'ok';
}
