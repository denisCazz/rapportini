import { prisma } from '@/lib/db';
import { normalizeUserRole, type UserRole } from '@/lib/roles';

export interface SessionUser {
  id: string;
  username: string;
  org_id: string;
  ruolo: UserRole;
  must_change_password: boolean;
}

/**
 * Stato utente letto dal database a ogni richiesta autenticata.
 *
 * Il JWT dice solo *chi* è l'utente: ruolo, organizzazione e stato attivo
 * vengono dal DB, così disattivazioni e cambi ruolo valgono subito e non
 * alla scadenza del token. Una cache breve evita una query per ogni asset.
 */
const CACHE_TTL_MS = 10_000;
const MAX_CACHE_ENTRIES = 1_000;

type CacheEntry = { user: SessionUser | null; expiresAt: number };
const cache = new Map<string, CacheEntry>();

export async function loadSessionUser(userId: string): Promise<SessionUser | null> {
  const now = Date.now();
  const cached = cache.get(userId);
  if (cached && cached.expiresAt > now) {
    return cached.user;
  }

  const row = await prisma.utenti.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      org_id: true,
      ruolo: true,
      attivo: true,
      must_change_password: true,
    },
  });

  const user: SessionUser | null =
    row && row.attivo !== false
      ? {
          id: row.id,
          username: row.username,
          org_id: row.org_id,
          ruolo: normalizeUserRole(row.ruolo),
          must_change_password: Boolean(row.must_change_password),
        }
      : null;

  if (cache.size >= MAX_CACHE_ENTRIES) {
    cache.clear();
  }
  cache.set(userId, { user, expiresAt: now + CACHE_TTL_MS });
  return user;
}

/** Da chiamare dopo modifiche a ruolo, stato attivo o password di un utente. */
export function invalidateSessionUser(userId: string): void {
  cache.delete(userId);
}

export function __clearSessionUserCacheForTests(): void {
  cache.clear();
}
