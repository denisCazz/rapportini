import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/db';
import { getOrgIdFromRequest, getUserIdFromRequest } from '@/lib/api-auth';
import { isPlatformAdmin } from '@/lib/roles';
import { createCatDipendenteSchema, updateCatDipendenteSchema, validateRequest } from '@/lib/validation';
import { invalidateSessionUser } from '@/lib/session-user';
import { writeAuditLog } from '@/lib/audit-log';
import { getClientIP } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ orgId: string }> };

const utenteSelect = {
  id: true,
  username: true,
  nome: true,
  cognome: true,
  email: true,
  telefono: true,
  qualifica: true,
  ruolo: true,
  attivo: true,
  ultimo_accesso: true,
  org_id: true,
} as const;

/** Solo l'admin piattaforma gestisce i CAT; il CAT deve esistere. */
async function guard(request: NextRequest, orgId: string) {
  if (!isPlatformAdmin(request.headers.get('x-user-ruolo'))) {
    return { error: NextResponse.json({ error: "Accesso riservato all'amministratore piattaforma" }, { status: 403 }) };
  }
  const cat = await prisma.organizzazioni.findFirst({
    where: { org_id: orgId, tipo: 'cat' },
    select: { org_id: true, nome_azienda: true },
  });
  if (!cat) {
    return { error: NextResponse.json({ error: 'CAT non trovato' }, { status: 404 }) };
  }
  return { cat };
}

function mapUtente(
  u: {
    id: string;
    username: string;
    nome: string;
    cognome: string;
    email: string | null;
    telefono: string | null;
    qualifica: string | null;
    ruolo: string;
    attivo: boolean | null;
    ultimo_accesso: Date | null;
    org_id: string;
  },
  rapportini = 0,
  orgLabel?: string
) {
  return {
    id: u.id,
    username: u.username,
    nome: u.nome,
    cognome: u.cognome,
    email: u.email,
    telefono: u.telefono,
    qualifica: u.qualifica,
    ruolo: u.ruolo,
    attivo: u.attivo !== false,
    ultimoAccesso: u.ultimo_accesso?.toISOString() ?? null,
    orgId: u.org_id,
    organizzazione: orgLabel ?? null,
    rapportini,
  };
}

// GET - Dipendenti del CAT + utenti che si possono assegnare
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const { orgId } = await params;
    const g = await guard(request, orgId);
    if (g.error) return g.error;

    const [dipendenti, candidati, orgs] = await Promise.all([
      prisma.utenti.findMany({
        where: { org_id: orgId },
        orderBy: [{ ruolo: 'asc' }, { cognome: 'asc' }],
        select: utenteSelect,
      }),
      // Assegnabili: utenti di altre organizzazioni, esclusi gli admin piattaforma
      prisma.utenti.findMany({
        where: { org_id: { not: orgId }, ruolo: { not: 'admin' } },
        orderBy: [{ cognome: 'asc' }, { nome: 'asc' }],
        select: utenteSelect,
      }),
      prisma.organizzazioni.findMany({ select: { org_id: true, nome_azienda: true } }),
    ]);

    const ids = [...dipendenti, ...candidati].map((u) => u.id);
    const counts = await prisma.rapportini.groupBy({
      by: ['utente_id'],
      where: { utente_id: { in: ids } },
      _count: { id: true },
    });
    const countByUser = new Map(counts.map((c) => [c.utente_id, c._count.id]));
    const orgLabel = new Map(orgs.map((o) => [o.org_id, o.nome_azienda || o.org_id]));

    return NextResponse.json({
      data: {
        cat: { orgId: g.cat.org_id, nome: g.cat.nome_azienda },
        dipendenti: dipendenti.map((u) => mapUtente(u, countByUser.get(u.id) ?? 0)),
        assegnabili: candidati.map((u) =>
          mapUtente(u, countByUser.get(u.id) ?? 0, orgLabel.get(u.org_id) ?? u.org_id)
        ),
      },
    });
  } catch (error) {
    console.error('GET dipendenti CAT error:', error);
    return NextResponse.json({ error: 'Errore nel caricamento dei dipendenti' }, { status: 500 });
  }
}

// POST - Crea un nuovo dipendente direttamente nel CAT
export async function POST(request: NextRequest, { params }: Params) {
  try {
    const { orgId } = await params;
    const g = await guard(request, orgId);
    if (g.error) return g.error;

    const validation = validateRequest(createCatDipendenteSchema, await request.json());
    if (!validation.success) {
      return NextResponse.json({ error: validation.errors.join(', ') }, { status: 400 });
    }
    const d = validation.data;

    const exists = await prisma.utenti.findFirst({
      where: { org_id: orgId, username: { equals: d.username, mode: 'insensitive' } },
      select: { id: true },
    });
    if (exists) {
      return NextResponse.json({ error: 'Username già usato in questo CAT' }, { status: 409 });
    }

    const created = await prisma.utenti.create({
      data: {
        org_id: orgId,
        username: d.username,
        password_hash: await bcrypt.hash(d.password, 12),
        nome: d.nome,
        cognome: d.cognome,
        email: d.email || null,
        telefono: d.telefono || null,
        qualifica: d.qualifica || (d.ruolo === 'admin_cat' ? 'Amministratore CAT' : 'Tecnico'),
        ruolo: d.ruolo,
        attivo: true,
        // Password scelta dall'admin: al primo accesso il dipendente la cambia
        must_change_password: true,
      },
      select: utenteSelect,
    });

    void writeAuditLog({
      org_id: getOrgIdFromRequest(request),
      user_id: getUserIdFromRequest(request),
      action: 'cat_dipendente_create',
      resource: `user:${created.id}`,
      details: { cat: orgId, ruolo: d.ruolo },
      ip: getClientIP(request),
    });

    return NextResponse.json({ data: mapUtente(created) }, { status: 201 });
  } catch (error) {
    console.error('POST dipendenti CAT error:', error);
    return NextResponse.json({ error: 'Errore nella creazione del dipendente' }, { status: 500 });
  }
}

// PATCH - Assegna un utente al CAT, cambia ruolo, attiva/disattiva o rimuove dal CAT
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { orgId } = await params;
    const g = await guard(request, orgId);
    if (g.error) return g.error;

    const validation = validateRequest(updateCatDipendenteSchema, await request.json());
    if (!validation.success) {
      return NextResponse.json({ error: validation.errors.join(', ') }, { status: 400 });
    }
    const action = validation.data;
    const requesterId = getUserIdFromRequest(request);
    const requesterOrg = getOrgIdFromRequest(request);

    const utente = await prisma.utenti.findUnique({
      where: { id: action.utente_id },
      select: { id: true, username: true, org_id: true, ruolo: true },
    });
    if (!utente || utente.ruolo === 'admin' || utente.id === requesterId) {
      return NextResponse.json({ error: 'Utente non modificabile' }, { status: 400 });
    }

    if (action.azione === 'assegna') {
      if (utente.org_id === orgId) {
        return NextResponse.json({ error: "L'utente fa già parte di questo CAT" }, { status: 400 });
      }
      const clash = await prisma.utenti.findFirst({
        where: { org_id: orgId, username: { equals: utente.username, mode: 'insensitive' } },
        select: { id: true },
      });
      if (clash) {
        return NextResponse.json(
          { error: `Nel CAT esiste già un utente "${utente.username}": rinominalo prima di assegnarlo` },
          { status: 409 }
        );
      }
      await prisma.utenti.update({
        where: { id: utente.id },
        data: { org_id: orgId, ruolo: action.ruolo, updated_at: new Date() },
      });
    } else {
      // Le altre azioni valgono solo per chi è già nel CAT
      if (utente.org_id !== orgId) {
        return NextResponse.json({ error: "L'utente non fa parte di questo CAT" }, { status: 400 });
      }
      if (action.azione === 'ruolo') {
        await prisma.utenti.update({ where: { id: utente.id }, data: { ruolo: action.ruolo, updated_at: new Date() } });
      } else if (action.azione === 'attivo') {
        await prisma.utenti.update({ where: { id: utente.id }, data: { attivo: action.attivo, updated_at: new Date() } });
      } else {
        // Rimuovi: torna nell'organizzazione dell'admin piattaforma (Eva) come operatore
        const clash = await prisma.utenti.findFirst({
          where: { org_id: requesterOrg, username: { equals: utente.username, mode: 'insensitive' } },
          select: { id: true },
        });
        if (clash) {
          return NextResponse.json(
            { error: `Esiste già un utente "${utente.username}" nella tua organizzazione` },
            { status: 409 }
          );
        }
        await prisma.utenti.update({
          where: { id: utente.id },
          data: { org_id: requesterOrg, ruolo: 'operatore', updated_at: new Date() },
        });
      }
    }

    // Ruolo/organizzazione cambiano subito anche per le sessioni aperte
    invalidateSessionUser(utente.id);

    void writeAuditLog({
      org_id: requesterOrg,
      user_id: requesterId,
      action: `cat_dipendente_${action.azione}`,
      resource: `user:${utente.id}`,
      details: { cat: orgId, from_org: utente.org_id },
      ip: getClientIP(request),
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('PATCH dipendenti CAT error:', error);
    return NextResponse.json({ error: "Errore nell'aggiornamento del dipendente" }, { status: 500 });
  }
}
