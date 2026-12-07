import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { getOrgIdFromRequest, getUserIdFromRequest } from '@/lib/api-auth';
import { isPlatformAdmin } from '@/lib/roles';
import { ALL_MODULE_CODES, PAID_MODULES, type ModuleCode } from '@/lib/modules';
import { getCatModuleCodes, setCatModuleActive } from '@/lib/cat-modules';
import { validateRequest } from '@/lib/validation';
import { writeAuditLog } from '@/lib/audit-log';
import { getClientIP } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ orgId: string }> };

const updateSchema = z.object({
  module_code: z.enum(ALL_MODULE_CODES as [ModuleCode, ...ModuleCode[]]),
  attivo: z.boolean(),
});

async function guard(request: NextRequest, orgId: string) {
  if (!isPlatformAdmin(request.headers.get('x-user-ruolo'))) {
    return NextResponse.json({ error: "Accesso riservato all'amministratore piattaforma" }, { status: 403 });
  }
  const cat = await prisma.organizzazioni.findFirst({ where: { org_id: orgId, tipo: 'cat' }, select: { org_id: true } });
  return cat ? null : NextResponse.json({ error: 'CAT non trovato' }, { status: 404 });
}

// GET - Moduli del CAT (valgono per tutti i suoi dipendenti)
export async function GET(request: NextRequest, { params }: Params) {
  const { orgId } = await params;
  const denied = await guard(request, orgId);
  if (denied) return denied;
  const attivi = await getCatModuleCodes(orgId);
  return NextResponse.json({
    data: PAID_MODULES.map((m) => ({ code: m.code, nome: m.nome, descrizione: m.descrizione, attivo: attivi.includes(m.code) })),
  });
}

// PUT - Abilita/disabilita un modulo per il CAT
export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const { orgId } = await params;
    const denied = await guard(request, orgId);
    if (denied) return denied;
    const validation = validateRequest(updateSchema, await request.json());
    if (!validation.success) {
      return NextResponse.json({ error: validation.errors.join(', ') }, { status: 400 });
    }
    await setCatModuleActive(orgId, validation.data.module_code, validation.data.attivo);
    void writeAuditLog({
      org_id: getOrgIdFromRequest(request),
      user_id: getUserIdFromRequest(request),
      action: 'cat_modulo_update',
      resource: `cat:${orgId}`,
      details: validation.data,
      ip: getClientIP(request),
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('PUT moduli CAT error:', error);
    return NextResponse.json({ error: 'Errore nel salvataggio del modulo' }, { status: 500 });
  }
}
