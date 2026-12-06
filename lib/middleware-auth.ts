/** Percorsi UI/API che richiedono ruolo admin (org admin o super-admin). */
export function requiresAdminAccess(pathname: string): boolean {
  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
    return true;
  }
  // Solo lista/creazione utenti: GET/PATCH/DELETE su /api/users/:id sono
  // gestiti nell'handler (profilo personale o admin su altri utenti).
  return pathname === '/api/users' || pathname === '/api/users/';
}

/** Percorsi raggiungibili senza login. */
const PUBLIC_PATHS = [
  '/login',
  '/register',
  '/register-cat',
  '/forgot-password',
  '/reset-password',
  '/privacy',
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/register-cat',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/stripe/webhook',
  '/api/cron/scadenze', // protetto da CRON_SECRET nell'handler
  '/api/health',
  '/api/public/cat-invite',
  '/_next',
  '/favicon.ico',
  '/logo.png',
  '/og-image.png',
  '/robots.txt',
  '/manifest.json',
  '/sw.js',
  '/icons',
];

/**
 * Match esatto o su confine di segmento: `/login` e `/login/x` sì, `/loginfoo` no.
 */
export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}

/** Header di identità impostati dal proxy: quelli in arrivo dal client vanno scartati. */
export const IDENTITY_HEADERS = [
  'x-user-id',
  'x-user-ruolo',
  'x-user-username',
  'x-user-idsocieta',
  'x-org-id',
  'x-tenant-id',
] as const;
