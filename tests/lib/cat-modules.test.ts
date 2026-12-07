import { beforeEach, describe, expect, it, vi } from 'vitest';

const catRows = vi.fn();
const userRow = vi.fn();
const userModuleRow = vi.fn();

vi.mock('@/lib/db', () => ({
  prisma: {
    organizzazioneModuli: { findMany: (...a: unknown[]) => catRows(...a) },
    utenti: { findFirst: (...a: unknown[]) => userRow(...a) },
    utenteModuli: { findFirst: (...a: unknown[]) => userModuleRow(...a), findMany: () => [] },
  },
}));

const { isModuleActiveForUser, getActiveModuleCodesForUser } = await import('@/lib/module-access');

beforeEach(() => {
  catRows.mockReset();
  userRow.mockReset();
  userModuleRow.mockReset();
});

describe('moduli a cascata CAT → dipendenti', () => {
  it('il dipendente CAT ha i moduli abilitati sul CAT', async () => {
    catRows.mockResolvedValue([{ moduli: { code: 'planner' } }]);
    expect(await isModuleActiveForUser('u1', 'cat-01234567890', 'planner')).toBe(true);
    expect(await getActiveModuleCodesForUser('u1', 'cat-01234567890')).toEqual(['planner']);
  });

  it('se il CAT non ha il modulo, il dipendente non lo ha anche con attivazione personale', async () => {
    catRows.mockResolvedValue([]);
    userRow.mockResolvedValue({ stripe_user_bundle_status: 'active' });
    userModuleRow.mockResolvedValue({ id: 'x' });
    expect(await isModuleActiveForUser('u1', 'cat-01234567890', 'preventivi')).toBe(false);
    expect(userModuleRow).not.toHaveBeenCalled();
  });

  it('fuori dai CAT resta la regola per utente', async () => {
    userRow.mockResolvedValue({ stripe_user_bundle_status: null });
    userModuleRow.mockResolvedValue({ id: 'x' });
    expect(await isModuleActiveForUser('u1', 'default', 'preventivi')).toBe(true);
    expect(catRows).not.toHaveBeenCalled();
  });
});
