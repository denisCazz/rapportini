import { NextRequest, NextResponse } from 'next/server';
import { getSafeErrorMessage } from '@/lib/api-error';
import { verifyToken, createTokenPair } from '@/lib/jwt';
import { prisma } from '@/lib/db';
import { resolveAuthOrgId } from '@/lib/api-auth';
import { authAccessCookieOptions, authRefreshCookieOptions } from '@/lib/cookie-options';
import { normalizeUserRole } from '@/lib/roles';
import { assertCatOrgAllowsAccess } from '@/lib/cat-status';

// POST - Refresh token
export async function POST(request: NextRequest) {
  try {
    const refreshToken = request.cookies.get('refresh_token')?.value;

    if (!refreshToken) {
      return NextResponse.json({ error: 'Refresh token mancante' }, { status: 401 });
    }

    const payload = await verifyToken(refreshToken);

    if (!payload || payload.type !== 'refresh') {
      return NextResponse.json({ error: 'Refresh token non valido' }, { status: 401 });
    }

    const orgId = payload.org_id || payload.idsocieta || (await resolveAuthOrgId(request));

    if (!orgId) {
      return NextResponse.json({ error: 'Organizzazione non configurata per il refresh token' }, { status: 401 });
    }

    const utente = await prisma.utenti.findFirst({
      where: { id: payload.userId, org_id: orgId },
      select: {
        id: true,
        username: true,
        ruolo: true,
        attivo: true,
        org_id: true,
        must_change_password: true,
      },
    });

    if (!utente || !utente.attivo) {
      const response = NextResponse.json({ error: 'Utente non trovato o disattivato' }, { status: 401 });
      response.cookies.delete('access_token');
      response.cookies.delete('refresh_token');
      return response;
    }

    const catAccess = await assertCatOrgAllowsAccess(utente.org_id || orgId);
    if (!catAccess.ok) {
      const response = NextResponse.json({ error: catAccess.error }, { status: 403 });
      response.cookies.delete('access_token');
      response.cookies.delete('refresh_token');
      return response;
    }

    const ruolo = normalizeUserRole(utente.ruolo);

    const { accessToken, refreshToken: newRefreshToken } = await createTokenPair({
      id: utente.id,
      username: utente.username,
      ruolo,
      org_id: utente.org_id || orgId,
      must_change_password: Boolean(utente.must_change_password),
    });

    const response = NextResponse.json({
      success: true,
      accessToken,
      refreshToken: newRefreshToken,
    });

    response.cookies.set('access_token', accessToken, authAccessCookieOptions(15 * 60));
    response.cookies.set('refresh_token', newRefreshToken, authRefreshCookieOptions(7 * 24 * 60 * 60));

    return response;
  } catch (error: unknown) {
    console.error('Error during token refresh:', error);
    const message = getSafeErrorMessage(error, 'Errore durante il refresh del token');
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
