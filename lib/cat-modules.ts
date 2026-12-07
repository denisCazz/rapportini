import { prisma } from '@/lib/db';
import { isCatOrgId } from '@/lib/cat-org';
import { ALL_MODULE_CODES, type ModuleCode } from '@/lib/modules';

/** Moduli abilitati dall'admin piattaforma per un CAT. */
export async function getCatModuleCodes(orgId: string): Promise<ModuleCode[]> {
  const rows = await prisma.organizzazioneModuli.findMany({
    where: { org_id: orgId, attivo: true },
    select: { moduli: { select: { code: true } } },
  });
  return rows
    .map((r) => r.moduli.code as ModuleCode)
    .filter((code) => ALL_MODULE_CODES.includes(code));
}

/**
 * Per i dipendenti di un CAT i moduli sono quelli del CAT (a cascata):
 * restituisce l'elenco da applicare, oppure null se l'organizzazione non è un CAT.
 */
export async function getCatCascadeModules(orgId: string): Promise<ModuleCode[] | null> {
  if (!isCatOrgId(orgId)) return null;
  return getCatModuleCodes(orgId);
}

export async function setCatModuleActive(orgId: string, moduleCode: ModuleCode, attivo: boolean): Promise<void> {
  const modulo = await prisma.moduli.findUnique({ where: { code: moduleCode }, select: { id: true } });
  if (!modulo) throw new Error('Modulo non trovato');
  await prisma.organizzazioneModuli.upsert({
    where: { org_id_modulo_id: { org_id: orgId, modulo_id: modulo.id } },
    create: { org_id: orgId, modulo_id: modulo.id, attivo },
    update: { attivo, updated_at: new Date() },
  });
}
