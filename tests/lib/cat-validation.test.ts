import { describe, expect, it } from 'vitest';
import { createCatSchema, createCatDipendenteSchema, updateCatDipendenteSchema } from '@/lib/validation';

const UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

describe('creazione CAT', () => {
  it('richiede ragione sociale e partita IVA di 11 cifre', () => {
    expect(createCatSchema.safeParse({ ragione_sociale: 'Caldo Service', partita_iva: '01234567890' }).success).toBe(true);
    expect(createCatSchema.safeParse({ ragione_sociale: 'Caldo Service', partita_iva: '123' }).success).toBe(false);
    expect(createCatSchema.safeParse({ ragione_sociale: '', partita_iva: '01234567890' }).success).toBe(false);
  });
});

describe('dipendenti CAT', () => {
  it('nuovo dipendente: password di almeno 8 caratteri, ruolo tecnico di default', () => {
    const ok = createCatDipendenteSchema.safeParse({ username: 'mverdi', password: 'Password1', nome: 'Mario', cognome: 'Verdi' });
    expect(ok.success && ok.data.ruolo).toBe('operatore');
    expect(createCatDipendenteSchema.safeParse({ username: 'mv', password: 'short', nome: 'M', cognome: 'V' }).success).toBe(false);
  });

  it('non permette di assegnare il ruolo admin piattaforma', () => {
    expect(updateCatDipendenteSchema.safeParse({ azione: 'ruolo', utente_id: UUID, ruolo: 'admin' }).success).toBe(false);
    expect(updateCatDipendenteSchema.safeParse({ azione: 'ruolo', utente_id: UUID, ruolo: 'admin_cat' }).success).toBe(true);
  });

  it('accetta solo azioni note', () => {
    expect(updateCatDipendenteSchema.safeParse({ azione: 'assegna', utente_id: UUID }).success).toBe(true);
    expect(updateCatDipendenteSchema.safeParse({ azione: 'rimuovi', utente_id: UUID }).success).toBe(true);
    expect(updateCatDipendenteSchema.safeParse({ azione: 'cancella', utente_id: UUID }).success).toBe(false);
  });
});
