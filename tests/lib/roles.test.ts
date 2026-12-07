import { describe, expect, it } from 'vitest';
import { canCreateRapportini } from '@/lib/roles';

describe('canCreateRapportini', () => {
  it('consente la creazione a tutti i ruoli', () => {
    expect(canCreateRapportini('operatore')).toBe(true);
    expect(canCreateRapportini('admin_cat')).toBe(true);
    expect(canCreateRapportini('admin')).toBe(true);
  });

  it('nega senza ruolo (utente non autenticato)', () => {
    expect(canCreateRapportini(null)).toBe(false);
    expect(canCreateRapportini(undefined)).toBe(false);
    expect(canCreateRapportini('')).toBe(false);
  });
});
