import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { getJwtSecretBytes } from '@/lib/jwt-secret';
import { isOrgAdminRole } from '@/lib/roles';
import { IDENTITY_HEADERS, isPublicPath, requiresAdminAccess } from '@/lib/middleware-auth';
import { loadSessionUser } from '@/lib/session-user';

interface AccessTokenPayload {
  userId?: string;
  type?: string;
}

// Verifica firma e scadenza del JWT. Errori di configurazione (JWT_SECRET) vengono rilanciati.
async function verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes());
    return payload as AccessTokenPayload;
  } catch (e) {
    if (e instanceof Error && e.message.includes('JWT_SECRET')) {
      throw e;
    }
    return null;
  }
}

function unauthorized(request: NextRequest, message: string, clearCookies = false) {
  if (request.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: message }, { status: 401 });
  }
  const response = NextResponse.redirect(new URL('/login', request.url));
  if (clearCookies) {
    response.cookies.delete('access_token');
    response.cookies.delete('refresh_token');
  }
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Gli header di identità li imposta solo il proxy: mai fidarsi di quelli del client.
  const requestHeaders = new Headers(request.headers);
  for (const header of IDENTITY_HEADERS) {
    requestHeaders.delete(header);
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  const cookieToken = request.cookies.get('access_token')?.value;
  const authHeader = request.headers.get('authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const accessToken = cookieToken || bearerToken;

  if (!accessToken) {
    return unauthorized(request, 'Non autenticato');
  }

  let payload: AccessTokenPayload | null;
  try {
    payload = await verifyAccessToken(accessToken);
  } catch {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Configurazione server incompleta' }, { status: 503 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (!payload || payload.type !== 'access' || !payload.userId) {
    return unauthorized(request, 'Token non valido o scaduto', true);
  }

  // Ruolo, organizzazione e stato attivo vengono dal DB, non dal token.
  let user: Awaited<ReturnType<typeof loadSessionUser>>;
  try {
    user = await loadSessionUser(payload.userId);
  } catch (error) {
    console.error('[proxy] Errore lettura utente:', error);
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Servizio non disponibile' }, { status: 503 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (!user) {
    return unauthorized(request, 'Account non attivo', true);
  }

  // Obbligo cambio password: solo logout, refresh, cambio password API, pagina dedicata
  if (user.must_change_password) {
    const allowedWhenMustChange =
      pathname === '/change-password-required' ||
      pathname.startsWith('/api/auth/logout') ||
      pathname.startsWith('/api/auth/refresh') ||
      /^\/api\/users\/[0-9a-f-]{36}\/password$/i.test(pathname);

    if (!allowedWhenMustChange) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { error: 'È necessario cambiare la password prima di continuare.' },
          { status: 403 }
        );
      }
      return NextResponse.redirect(new URL('/change-password-required', request.url));
    }
  }

  if (requiresAdminAccess(pathname) && !isOrgAdminRole(user.ruolo)) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Accesso non autorizzato' }, { status: 403 });
    }
    return NextResponse.redirect(new URL('/', request.url));
  }

  requestHeaders.set('x-user-id', user.id);
  requestHeaders.set('x-user-ruolo', user.ruolo);
  requestHeaders.set('x-user-username', user.username);
  requestHeaders.set('x-org-id', user.org_id);
  requestHeaders.set('x-tenant-id', user.org_id);

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    /*
     * Tutti i percorsi tranne file statici e immagini:
     * - _next/static, _next/image, favicon.ico, file immagine in public/
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif)$).*)',
  ],
};
