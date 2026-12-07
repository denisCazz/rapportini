import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getOrgIdFromRequest, getUserIdFromRequest } from '@/lib/api-auth';
import { isOrgAdminRole } from '@/lib/roles';
import { getSafeErrorMessage } from '@/lib/api-error';
import { Prisma } from '@prisma/client';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const TREND_MONTHS = 6;

function buildBaseWhere(orgId: string, userRole: string, userId: string | null): Prisma.RapportiniWhereInput {
  const where: Prisma.RapportiniWhereInput = { org_id: orgId };
  if (!isOrgAdminRole(userRole) && userId) {
    where.utente_id = userId;
  }
  return where;
}

// GET - Conteggi aggregati per KPI dashboard (senza caricare l'elenco completo)
export async function GET(request: NextRequest) {
  try {
    const userId = getUserIdFromRequest(request);
    const orgId = getOrgIdFromRequest(request);
    const userRole = request.headers.get('x-user-ruolo') || 'operatore';
    const where = buildBaseWhere(orgId, userRole, userId);

    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const in30Days = new Date(todayUtc.getTime() + 30 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
    const trendStart = new Date(Date.UTC(now.getFullYear(), now.getMonth() - (TREND_MONTHS - 1), 1));

    const [total, byTipoStufa, thisMonth, clienti, trendRows, upcomingCount, overdueCount, upcoming] =
      await Promise.all([
        prisma.rapportini.count({ where }),
        prisma.rapportini.groupBy({ by: ['tipo_stufa'], where, _count: { _all: true } }),
        prisma.rapportini.count({ where: { ...where, data_intervento: { gte: monthStart } } }),
        prisma.rapportini.findMany({ where, distinct: ['cliente_id'], select: { cliente_id: true } }),
        prisma.rapportini.findMany({
          where: { ...where, data_intervento: { gte: trendStart } },
          select: { data_intervento: true, tipo_stufa: true },
        }),
        prisma.rapportini.count({
          where: { ...where, prossimo_intervento: { gte: todayUtc, lte: in30Days } },
        }),
        prisma.rapportini.count({
          where: { ...where, prossimo_intervento: { lt: todayUtc, gte: new Date(todayUtc.getTime() - 180 * 864e5) } },
        }),
        prisma.rapportini.findMany({
          where: { ...where, prossimo_intervento: { gte: todayUtc, lte: in30Days } },
          orderBy: { prossimo_intervento: 'asc' },
          take: 5,
          select: {
            id: true,
            prossimo_intervento: true,
            tipo_stufa: true,
            marca: true,
            modello: true,
            clienti: { select: { nome: true, cognome: true, citta: true, telefono: true } },
          },
        }),
      ]);

    let pellet = 0;
    let legno = 0;
    for (const row of byTipoStufa) {
      if (row.tipo_stufa === 'pellet') pellet = row._count._all;
      else if (row.tipo_stufa === 'legno') legno = row._count._all;
    }

    // Trend: un bucket per mese (YYYY-MM), anche vuoto
    const monthly = Array.from({ length: TREND_MONTHS }, (_, i) => {
      const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - (TREND_MONTHS - 1) + i, 1));
      return { month: d.toISOString().slice(0, 7), pellet: 0, legno: 0 };
    });
    const byMonth = new Map(monthly.map((m) => [m.month, m]));
    for (const r of trendRows) {
      const bucket = byMonth.get(r.data_intervento.toISOString().slice(0, 7));
      if (!bucket) continue;
      if (r.tipo_stufa === 'legno') bucket.legno += 1;
      else bucket.pellet += 1;
    }

    const response = NextResponse.json({
      total,
      pellet,
      legno,
      thisMonth,
      clienti: clienti.length,
      monthly,
      scadenze: {
        prossime30: upcomingCount,
        scadute: overdueCount,
        elenco: upcoming.map((r) => ({
          id: r.id,
          data: r.prossimo_intervento?.toISOString().slice(0, 10) ?? null,
          cliente: `${r.clienti.nome} ${r.clienti.cognome}`.trim(),
          citta: r.clienti.citta,
          telefono: r.clienti.telefono,
          stufa: [r.marca, r.modello].filter(Boolean).join(' '),
          tipoStufa: r.tipo_stufa,
        })),
      },
    });
    response.headers.set('Cache-Control', 'no-store, must-revalidate');
    return response;
  } catch (error: unknown) {
    console.error('Error fetching rapportini summary:', error);
    return NextResponse.json(
      { error: getSafeErrorMessage(error, 'Errore nel recupero del riepilogo') },
      { status: 500 }
    );
  }
}
