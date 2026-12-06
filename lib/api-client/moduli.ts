/** Client API — Moduli: pianificazione, assegnazione, scadenze, planner, docs. */
import type {
  EventoCalendario,
  InterventoPianificato,
  ScadenzaManutenzione,
  TecnicoCaricoLavoro,
  PlannerPercorso,
  PlannerClienteListItem,
  PlannerClienteDettaglio,
  ClienteNotaCrm,
  ClienteContattoCrm,
} from '@/types';
import type { RapportinoFormValues } from '@/lib/validators/rapportino-form';
import { fetchWithAuth, getApiErrorMessage, getAuthHeaders, parseResponseBody } from '../api-helpers';
import { API_BASE } from './shared';

export const moduliApi = {
  // Moduli — Pianificazione interventi
  getPianificazione: async (dataInizio: string, dataFine: string): Promise<{
    eventi: EventoCalendario[];
    interventi: InterventoPianificato[];
  }> => {
    const params = new URLSearchParams({ dataInizio, dataFine });
    const response = await fetchWithAuth(`${API_BASE}/moduli/pianificazione?${params}`, {
      headers: getAuthHeaders(),
    });
    const result = await parseResponseBody<{ data?: { eventi: EventoCalendario[]; interventi: InterventoPianificato[] }; error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero della pianificazione'));
    }
    return result?.data ?? { eventi: [], interventi: [] };
  },

  createInterventoPianificato: async (data: {
    titolo: string;
    descrizione?: string;
    dataPianificata: string;
    oraPianificata?: string;
    clienteId?: string;
    utenteId?: string;
  }): Promise<InterventoPianificato> => {
    const response = await fetchWithAuth(`${API_BASE}/moduli/pianificazione`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const result = await parseResponseBody<{ data?: InterventoPianificato; error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nella creazione'));
    }
    return result!.data!;
  },

  updateInterventoPianificato: async (
    id: string,
    data: Partial<{
      titolo: string;
      descrizione: string | null;
      dataPianificata: string;
      oraPianificata: string | null;
      clienteId: string | null;
      utenteId: string | null;
      stato: 'pianificato' | 'completato' | 'annullato';
    }>
  ): Promise<InterventoPianificato> => {
    const response = await fetchWithAuth(`${API_BASE}/moduli/pianificazione/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const result = await parseResponseBody<{ data?: InterventoPianificato; error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nell\'aggiornamento'));
    }
    return result!.data!;
  },

  deleteInterventoPianificato: async (id: string): Promise<void> => {
    const response = await fetchWithAuth(`${API_BASE}/moduli/pianificazione/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const result = await parseResponseBody<{ error?: string }>(response);
      throw new Error(getApiErrorMessage(result, 'Errore nell\'eliminazione'));
    }
  },

  getInterventoPianificatoPrefill: async (id: string): Promise<{
    interventoId: string;
    titolo: string;
    stato: string;
    prefill: Partial<RapportinoFormValues>;
  }> => {
    const response = await fetchWithAuth(`${API_BASE}/interventi-pianificati/${id}`, {
      headers: getAuthHeaders(),
    });
    const result = await parseResponseBody<{
      data?: {
        interventoId: string;
        titolo: string;
        stato: string;
        prefill: Partial<RapportinoFormValues>;
      };
      error?: string;
    }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero dell\'intervento'));
    }
    return result!.data!;
  },

  completaInterventoPianificato: async (id: string): Promise<void> => {
    const response = await fetchWithAuth(`${API_BASE}/interventi-pianificati/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ stato: 'completato' }),
    });
    if (!response.ok) {
      const result = await parseResponseBody<{ error?: string }>(response);
      throw new Error(getApiErrorMessage(result, 'Errore nel completamento'));
    }
  },

  // Moduli — Assegnazione lavori
  getAssegnazioneLavori: async (dataInizio?: string, dataFine?: string): Promise<{
    tecnici: TecnicoCaricoLavoro[];
    nonAssegnati: InterventoPianificato[];
    totaleInterventi: number;
  }> => {
    const params = new URLSearchParams();
    if (dataInizio) params.set('dataInizio', dataInizio);
    if (dataFine) params.set('dataFine', dataFine);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetchWithAuth(`${API_BASE}/moduli/assegnazione${qs}`, {
      headers: getAuthHeaders(),
    });
    const result = await parseResponseBody<{
      data?: { tecnici: TecnicoCaricoLavoro[]; nonAssegnati: InterventoPianificato[]; totaleInterventi: number };
      error?: string;
    }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero assegnazioni'));
    }
    return result?.data ?? { tecnici: [], nonAssegnati: [], totaleInterventi: 0 };
  },

  assegnaIntervento: async (interventoId: string, utenteId: string | null): Promise<InterventoPianificato> => {
    const response = await fetchWithAuth(`${API_BASE}/moduli/assegnazione`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ interventoId, utenteId }),
    });
    const result = await parseResponseBody<{ data?: InterventoPianificato; error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nell\'assegnazione'));
    }
    return result!.data!;
  },

  // Moduli — Scadenze manutenzioni
  getScadenze: async (filtro?: string): Promise<{
    scadenze: ScadenzaManutenzione[];
    riepilogo: { totale: number; scaduti: number; urgenti: number; prossimi: number; nonNotificati: number };
  }> => {
    const params = filtro ? `?filtro=${filtro}` : '';
    const response = await fetchWithAuth(`${API_BASE}/moduli/scadenze${params}`, {
      headers: getAuthHeaders(),
    });
    const result = await parseResponseBody<{
      data?: {
        scadenze: ScadenzaManutenzione[];
        riepilogo: { totale: number; scaduti: number; urgenti: number; prossimi: number; nonNotificati: number };
      };
      error?: string;
    }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero scadenze'));
    }
    return result?.data ?? { scadenze: [], riepilogo: { totale: 0, scaduti: 0, urgenti: 0, prossimi: 0, nonNotificati: 0 } };
  },

  segnaScadenzaNotificata: async (
    rapportinoId: string,
    dataScadenza: string,
    inviaEmail = false
  ): Promise<void> => {
    const response = await fetchWithAuth(`${API_BASE}/moduli/scadenze`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ rapportinoId, dataScadenza, inviaEmail }),
    });
    if (!response.ok) {
      const result = await parseResponseBody<{ error?: string }>(response);
      throw new Error(getApiErrorMessage(result, 'Errore nella notifica'));
    }
  },

  getTecniciModulo: async (): Promise<Array<{ id: string; nome: string; cognome: string; qualifica?: string | null }>> => {
    const response = await fetchWithAuth(`${API_BASE}/moduli/tecnici`, {
      headers: getAuthHeaders(),
    });
    const result = await parseResponseBody<{ data?: Array<{ id: string; nome: string; cognome: string; qualifica?: string | null }>; error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero tecnici'));
    }
    return result?.data ?? [];
  },

  // Moduli — Planner (percorsi + CRM)
  getPlannerPercorso: async (data: string, utenteId?: string, geocodifica = false): Promise<PlannerPercorso> => {
    const params = new URLSearchParams({ data });
    if (utenteId) params.set('utenteId', utenteId);
    if (geocodifica) params.set('geocodifica', 'true');
    const response = await fetchWithAuth(`${API_BASE}/moduli/planner?${params}`, {
      headers: getAuthHeaders(),
    });
    const result = await parseResponseBody<{ data?: PlannerPercorso; error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero del percorso'));
    }
    return result!.data!;
  },

  optimizePlannerPercorso: async (data: string, utenteId?: string): Promise<{
    percorso: PlannerPercorso['percorso'];
    mapsUrl: string;
    orariAggiornati: number;
  }> => {
    const response = await fetchWithAuth(`${API_BASE}/moduli/planner`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ data, utenteId, geocodificaMancanti: true }),
    });
    const result = await parseResponseBody<{
      data?: { percorso: PlannerPercorso['percorso']; mapsUrl: string; orariAggiornati: number };
      error?: string;
    }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nell\'ottimizzazione del percorso'));
    }
    return result!.data!;
  },

  getPlannerClienti: async (q?: string): Promise<PlannerClienteListItem[]> => {
    const params = q ? `?q=${encodeURIComponent(q)}` : '';
    const response = await fetchWithAuth(`${API_BASE}/moduli/planner/clienti${params}`, {
      headers: getAuthHeaders(),
    });
    const result = await parseResponseBody<{ data?: PlannerClienteListItem[]; error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero contatti'));
    }
    return result?.data ?? [];
  },

  getPlannerCliente: async (id: string): Promise<PlannerClienteDettaglio> => {
    const response = await fetchWithAuth(`${API_BASE}/moduli/planner/clienti/${id}`, {
      headers: getAuthHeaders(),
    });
    const result = await parseResponseBody<{ data?: PlannerClienteDettaglio; error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero del cliente'));
    }
    return result!.data!;
  },

  updatePlannerCliente: async (
    id: string,
    data: Partial<{
      nome: string;
      cognome: string;
      telefono: string;
      email: string | null;
      indirizzo: string;
      citta: string;
      cap: string;
      provincia: string | null;
      note: string | null;
    }>
  ): Promise<{ id: string; nome: string; cognome: string; telefono: string; email?: string; indirizzo: string; citta: string }> => {
    const response = await fetchWithAuth(`${API_BASE}/moduli/planner/clienti/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const result = await parseResponseBody<{
      data?: { id: string; nome: string; cognome: string; telefono: string; email?: string; indirizzo: string; citta: string };
      error?: string;
    }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nell\'aggiornamento del cliente'));
    }
    return result!.data!;
  },

  addPlannerClienteNota: async (clienteId: string, testo: string): Promise<ClienteNotaCrm> => {
    const response = await fetchWithAuth(`${API_BASE}/moduli/planner/clienti/${clienteId}/note`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ testo }),
    });
    const result = await parseResponseBody<{ data?: ClienteNotaCrm; error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nella creazione della nota'));
    }
    return result!.data!;
  },

  addPlannerClienteContatto: async (
    clienteId: string,
    data: { nome: string; ruolo?: string; telefono?: string; email?: string; principale?: boolean }
  ): Promise<ClienteContattoCrm> => {
    const response = await fetchWithAuth(`${API_BASE}/moduli/planner/clienti/${clienteId}/contatti`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const result = await parseResponseBody<{ data?: ClienteContattoCrm; error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nella creazione del contatto'));
    }
    return result!.data!;
  },

  deletePlannerClienteContatto: async (clienteId: string, contattoId: string): Promise<void> => {
    const response = await fetchWithAuth(
      `${API_BASE}/moduli/planner/clienti/${clienteId}/contatti?contattoId=${encodeURIComponent(contattoId)}`,
      { method: 'DELETE', headers: getAuthHeaders() }
    );
    if (!response.ok) {
      const result = await parseResponseBody<{ error?: string }>(response);
      throw new Error(getApiErrorMessage(result, 'Errore nell\'eliminazione del contatto'));
    }
  },

  // Ottieni documentazione API
  getApiDocs: async () => {
    const response = await fetch(`${API_BASE}/docs`);
    if (!response.ok) {
      throw new Error('Errore nel recupero della documentazione API');
    }
    return response.json();
  },
};
