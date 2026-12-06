/** Client API — Rapportini, immagini e KPI. */
import type {
  Rapportino,
  RapportinoImmagine,
} from '@/types';
import { auth } from '../auth';
import { fetchWithAuth, getApiErrorMessage, getAuthHeaders, parseResponseBody } from '../api-helpers';
import { API_BASE, buildQueryString, type PaginatedResponse, type RapportiniFilters, type RapportiniSummary } from './shared';

export const rapportiniApi = {
  // Ottieni tutti i rapportini (filtrati per utente se operatore)
  getRapportini: async (filters?: RapportiniFilters): Promise<Rapportino[]> => {
    const headers = getAuthHeaders();
    const queryString = filters ? buildQueryString(filters) : '';
    const response = await fetchWithAuth(`${API_BASE}/rapportini${queryString}`, {
      headers,
    });
    const result = await parseResponseBody<{ data?: Rapportino[]; error?: string } | Rapportino[]>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero dei rapportini'));
    }
    // Supporta sia la vecchia risposta (array) che la nuova (paginata)
    return Array.isArray(result) ? result : (result?.data ?? []);
  },

  // Ottieni rapportini con paginazione
  getRapportiniPaginated: async (filters?: RapportiniFilters): Promise<PaginatedResponse<Rapportino>> => {
    const headers = getAuthHeaders();
    const queryString = filters ? buildQueryString(filters) : '';
    const response = await fetchWithAuth(`${API_BASE}/rapportini${queryString}`, {
      headers,
    });
    const result = await parseResponseBody<PaginatedResponse<Rapportino> & { error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero dei rapportini'));
    }
    return result as PaginatedResponse<Rapportino>;
  },

  // Crea un nuovo rapportino
  createRapportino: async (rapportino: Rapportino): Promise<{ id: string; success: boolean }> => {
    const user = auth.getUser();
    if (!user) {
      throw new Error('Utente non autenticato');
    }

    const response = await fetchWithAuth(`${API_BASE}/rapportini`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        rapportino,
        userId: user.id,
      }),
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Errore nella creazione del rapportino');
    }
    return response.json();
  },

  // Ottieni un singolo rapportino per ID
  getRapportino: async (id: string): Promise<Rapportino> => {
    const headers = getAuthHeaders();
    const response = await fetchWithAuth(`${API_BASE}/rapportini/${id}`, {
      headers,
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Errore nel recupero del rapportino');
    }
    return response.json();
  },

  // Modifica un rapportino esistente
  updateRapportino: async (id: string, rapportino: Rapportino): Promise<void> => {
    const response = await fetchWithAuth(`${API_BASE}/rapportini/${id}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ rapportino }),
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Errore nella modifica del rapportino');
    }
  },

  // Immagini rapportino (opzionali)
  getRapportinoImmagini: async (rapportinoId: string): Promise<RapportinoImmagine[]> => {
    const response = await fetchWithAuth(`${API_BASE}/rapportini/${rapportinoId}/immagini`, {
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Errore nel recupero immagini');
    }
    const result = await response.json();
    return result.data;
  },

  uploadRapportinoImmagine: async (rapportinoId: string, file: File, caption?: string): Promise<RapportinoImmagine> => {
    const formData = new FormData();
    formData.append('file', file);
    if (caption) formData.append('caption', caption);

    const response = await fetchWithAuth(`${API_BASE}/rapportini/${rapportinoId}/immagini`, {
      method: 'POST',
      headers: getAuthHeaders({ skipContentType: true }),
      body: formData,
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Errore nel caricamento immagine');
    }
    const result = await response.json();
    return result.data;
  },

  uploadRapportinoImmagini: async (rapportinoId: string, files: File[]): Promise<RapportinoImmagine[]> => {
    const results: RapportinoImmagine[] = [];
    for (const file of files) {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetchWithAuth(`${API_BASE}/rapportini/${rapportinoId}/immagini`, {
        method: 'POST',
        headers: getAuthHeaders({ skipContentType: true }),
        body: formData,
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Errore nel caricamento immagine');
      }
      const result = await response.json();
      results.push(result.data);
    }
    return results;
  },

  deleteRapportinoImmagine: async (rapportinoId: string, imageId: string): Promise<void> => {
    const response = await fetchWithAuth(`${API_BASE}/rapportini/${rapportinoId}/immagini/${imageId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Errore nell'eliminazione immagine");
    }
  },

  // Elimina un rapportino
  deleteRapportino: async (id: string): Promise<void> => {
    const headers = getAuthHeaders();
    const response = await fetchWithAuth(`${API_BASE}/rapportini/${id}`, {
      method: 'DELETE',
      headers,
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Errore nell\'eliminazione del rapportino');
    }
  },

  // KPI dashboard (conteggi globali, non limitati alla pagina corrente)
  getRapportiniSummary: async (): Promise<RapportiniSummary> => {
    const response = await fetchWithAuth(`${API_BASE}/rapportini/summary`, {
      headers: getAuthHeaders(),
    });
    const result = await parseResponseBody<RapportiniSummary & { error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero del riepilogo'));
    }
    return result as RapportiniSummary;
  },
};
