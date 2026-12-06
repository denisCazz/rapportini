// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { SessionUser } from '@/lib/session-user';

const loadSessionUser = vi.fn<(id: string) => Promise<SessionUser | null>>();

vi.mock('@/lib/session-user', () => ({
  loadSessionUser: (id: string) => loadSessionUser(id),
}));

process.env.JWT_SECRET = 'test-secret-for-proxy-tests-0123456789abcdef';

const { proxy } = await import('@/proxy');
const { createAccessToken, createRefreshToken } = await import('@/lib/jwt');

const USER_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

function activeUser(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: USER_ID,
    username: 'mario',
    org_id: 'org-eva',
    ruolo: 'operatore',
    must_change_password: false,
    ...overrides,
  };
}

let accessToken: string;

beforeAll(async () => {
  // Il token dice "admin" su un'altra org: il proxy deve ignorarlo e usare il DB.
  accessToken = await createAccessToken({
    userId: USER_ID,
    username: 'mario',
    org_id: 'org-altra',
    ruolo: 'admin',
  });
});

beforeEach(() => {
  loadSessionUser.mockReset();
});

function request(path: string, init: { token?: string; headers?: Record<string, string> } = {}) {
  const headers = new Headers(init.headers);
  if (init.token) headers.set('cookie', `access_token=${init.token}`);
  return new NextRequest(new URL(path, 'http://localhost:3000'), { headers });
}

/** Header di richiesta che il proxy inoltra all'handler. */
function forwarded(res: Response, name: string): string | null {
  return res.headers.get(`x-middleware-request-${name}`);
}

describe('proxy', () => {
  it('scarta gli header di identità inviati dal client anche sui percorsi pubblici', async () => {
    const res = await proxy(
      request('/api/auth/refresh', { headers: { 'x-user-id': 'falso', 'x-org-id': 'org-altra' } })
    );
    expect(res.status).toBe(200);
    expect(forwarded(res, 'x-user-id')).toBeNull();
    expect(forwarded(res, 'x-org-id')).toBeNull();
    expect(loadSessionUser).not.toHaveBeenCalled();
  });

  it('401 senza token sulle API', async () => {
    const res = await proxy(request('/api/rapportini'));
    expect(res.status).toBe(401);
  });

  it('rifiuta un refresh token usato come access token', async () => {
    const refresh = await createRefreshToken({
      userId: USER_ID,
      username: 'mario',
      org_id: 'org-eva',
      ruolo: 'operatore',
    });
    const res = await proxy(request('/api/rapportini', { token: refresh }));
    expect(res.status).toBe(401);
  });

  it('usa ruolo e org dal DB, non dal token', async () => {
    loadSessionUser.mockResolvedValue(activeUser());
    const res = await proxy(
      request('/api/rapportini', { token: accessToken, headers: { 'x-user-ruolo': 'admin' } })
    );
    expect(res.status).toBe(200);
    expect(forwarded(res, 'x-user-id')).toBe(USER_ID);
    expect(forwarded(res, 'x-user-ruolo')).toBe('operatore');
    expect(forwarded(res, 'x-org-id')).toBe('org-eva');
  });

  it('blocca le API admin se nel DB l’utente non è più admin', async () => {
    loadSessionUser.mockResolvedValue(activeUser({ ruolo: 'operatore' }));
    const res = await proxy(request('/api/admin/statistics', { token: accessToken }));
    expect(res.status).toBe(403);
  });

  it('blocca subito un utente disattivato con token ancora valido', async () => {
    loadSessionUser.mockResolvedValue(null);
    const res = await proxy(request('/api/rapportini', { token: accessToken }));
    expect(res.status).toBe(401);
  });

  it('impone il cambio password letto dal DB', async () => {
    loadSessionUser.mockResolvedValue(activeUser({ must_change_password: true }));
    const api = await proxy(request('/api/rapportini', { token: accessToken }));
    expect(api.status).toBe(403);

    const allowed = await proxy(request(`/api/users/${USER_ID}/password`, { token: accessToken }));
    expect(allowed.status).toBe(200);
  });

  it('503 se il DB non risponde', async () => {
    loadSessionUser.mockRejectedValue(new Error('db down'));
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await proxy(request('/api/rapportini', { token: accessToken }));
    expect(res.status).toBe(503);
    spy.mockRestore();
  });
});
