import { NextRequest, NextResponse } from 'next/server';
import { isModuleActiveForUser, refreshUserStripeSubscriptions } from '@/lib/module-access';
import { isStripeConfigured } from '@/lib/stripe';
import { getCatCascadeModules } from '@/lib/cat-modules';
import { ModuleCode } from '@/lib/modules';
import { requireAuthenticatedTenant } from '@/lib/tenant-context';
import { isPlatformAdmin } from '@/lib/roles';

export interface ModuleAuthUser {
  id: string;
  ruolo: string;
  org_id: string;
}

export type ModuleAuthResult =
  | { ok: true; user: ModuleAuthUser }
  | { ok: false; response: NextResponse };

export async function requireModuleAccess(
  request: NextRequest,
  moduleCode: ModuleCode
): Promise<ModuleAuthResult> {
  const tenant = await requireAuthenticatedTenant(request);
  if (!tenant.ok) {
    return { ok: false, response: tenant.response };
  }

  const user = tenant.user;

  if (isPlatformAdmin(user.ruolo)) {
    return { ok: true, user };
  }

  // Dipendenti CAT (admin CAT inclusi): solo i moduli abilitati sul CAT dall'admin piattaforma
  const catModules = await getCatCascadeModules(user.org_id);
  if (catModules) {
    return catModules.includes(moduleCode)
      ? { ok: true, user }
      : {
          ok: false,
          response: NextResponse.json({ error: 'Modulo non abilitato per il tuo centro assistenza' }, { status: 403 }),
        };
  }

  if (isStripeConfigured()) {
    try {
      await refreshUserStripeSubscriptions(user.id, user.org_id);
    } catch (error) {
      console.error('[stripe] refresh on module API failed:', error);
    }
  }

  const active = await isModuleActiveForUser(user.id, user.org_id, moduleCode);
  if (!active) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Modulo non attivo per il tuo account' }, { status: 403 }),
    };
  }

  return { ok: true, user };
}
