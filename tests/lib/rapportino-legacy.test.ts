import { describe, expect, it } from 'vitest';
import { mapDbRowToRapportino } from '@/lib/rapportino-db';
import { rapportinoSchema } from '@/lib/validation';

type DbRow = Parameters<typeof mapDbRowToRapportino>[0];

/** Rapportino come può esserci nel DB da versioni precedenti dell'app. */
function legacyRow(overrides: Record<string, unknown> = {}): DbRow {
  return {
    id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    org_id: 'default',
    utente_id: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    cliente_id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    data_richiesta: null,
    data_intervento: new Date('2023-11-15T00:00:00Z'),
    ora_intervento: new Date('1970-01-01T09:30:00Z'),
    tipologia_intervento: null,
    tipo_stufa: 'pellet',
    marca: 'Marca storica con nome molto lungo oltre cento caratteri '.repeat(2).trim(),
    modello: 'Modello X',
    numero_serie: null,
    data_acquisto: null,
    rivenditore: null,
    tipo_intervento: 'Pulizia annuale',
    motivo_chiamata: null,
    codice_errore: null,
    verifiche: null,
    installazione_eseguita_da: null,
    descrizione: 'Pulizia completa '.repeat(150).trim(),
    spiegata_manutenzione: null,
    impianto_elettrico: null,
    condotto_fumi: null,
    installazione_uni10683: null,
    controllo_parametri: null,
    presa_visione_condizioni_garanzia: null,
    tipologia_installazione: 'valore-non-piu-previsto',
    note_installazione: null,
    prossimo_intervento: null,
    materiali_utilizzati: 'Guarnizioni; '.repeat(100).trim(),
    note: null,
    firma_cliente_privacy: null,
    firma_operatore: null,
    firma_cliente: null,
    data_creazione: new Date('2023-11-15T10:00:00Z'),
    created_at: null,
    updated_at: null,
    utenti: { nome: 'Mario', cognome: 'Rossi', telefono: null, email: null, qualifica: null },
    clienti: {
      id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      org_id: 'default',
      nome: 'Anna',
      cognome: 'Bianchi',
      ragione_sociale: null,
      via: null,
      numero_civico: null,
      indirizzo: 'Via Roma 1',
      citta: 'Torino',
      cap: '10100-TO',
      provincia: null,
      telefono: '011 1234567 / 333 1234567',
      email: null,
      partita_iva: null,
      codice_fiscale: null,
      lat: null,
      lng: null,
      geocoded_at: null,
      created_at: null,
      updated_at: null,
    },
    ...overrides,
  } as unknown as DbRow;
}

describe('rapportini storici', () => {
  it('restano modificabili: il dato letto dal DB passa la validazione del PATCH', () => {
    const rapportino = mapDbRowToRapportino(legacyRow());
    const result = rapportinoSchema.safeParse(rapportino);
    if (!result.success) {
      throw new Error(result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n'));
    }
    expect(result.success).toBe(true);
  });

  it('scarta valori enum non più previsti invece di bloccare il salvataggio', () => {
    const rapportino = mapDbRowToRapportino(
      legacyRow({ tipologia_intervento: 'tipo-rimosso', tipologia_installazione: 'boh' })
    );
    expect(rapportino.intervento.tipologiaIntervento).toBeUndefined();
    expect(rapportino.intervento.tipologiaInstallazione).toBeUndefined();
  });
});
