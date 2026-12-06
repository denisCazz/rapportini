/** Client API — Statistiche e clienti (admin). */
import type {
  ClientiAdminResponse,
} from '@/types';
import { fetchWithAuth, getApiErrorMessage, getAuthHeaders, parseResponseBody } from '../api-helpers';
import { API_BASE, type AdminStatisticsResponse } from './shared';

export const adminApi = {
  // Ottieni statistiche admin
  getStatistics: async (): Promise<AdminStatisticsResponse> => {
    const headers = getAuthHeaders();
    const response = await fetchWithAuth(`${API_BASE}/admin/statistics`, {
      headers,
    });
    const result = await parseResponseBody<AdminStatisticsResponse & { error?: string } | unknown[]>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero delle statistiche'));
    }
    // Retrocompatibilità: risposta legacy (array puro)
    if (Array.isArray(result)) {
      return { clienti: result as AdminStatisticsResponse['clienti'], trendMensile: [] };
    }
    return result as AdminStatisticsResponse;
  },

  // Ottieni elenco clienti con statistiche (admin)
  getClientiAdmin: async (): Promise<ClientiAdminResponse> => {
    const headers = getAuthHeaders();
    const response = await fetchWithAuth(`${API_BASE}/admin/clienti`, {
      headers,
    });
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Errore nel recupero dei clienti');
    }
    return response.json();
  },
};
