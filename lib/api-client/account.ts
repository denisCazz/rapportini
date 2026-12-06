/** Client API — Profilo utente, impostazioni organizzazione, GDPR. */
import type {
  AziendaSettings,
} from '@/types';
import { fetchWithAuth, getApiErrorMessage, getAuthHeaders, parseResponseBody } from '../api-helpers';
import { API_BASE } from './shared';

export const accountApi = {
  // Ottieni profilo utente
  getUserProfile: async (userId: string): Promise<{
    id: string;
    username: string;
    ruolo: string;
    nome: string;
    cognome: string;
    telefono: string | null;
    email: string | null;
    qualifica: string | null;
    firma: string | null;
    attivo: boolean;
  }> => {
    const response = await fetchWithAuth(`${API_BASE}/users/${userId}`, {
      headers: getAuthHeaders(),
    });
    const result = await parseResponseBody<{ data?: {
      id: string;
      username: string;
      ruolo: string;
      nome: string;
      cognome: string;
      telefono: string | null;
      email: string | null;
      qualifica: string | null;
      firma: string | null;
      attivo: boolean;
    }; error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel recupero del profilo'));
    }
    if (!result?.data) {
      throw new Error('Profilo non trovato');
    }
    return result.data;
  },

  // Cambia password (self-service)
  changePassword: async (
    userId: string,
    data: { currentPassword: string; newPassword: string; confirmPassword: string }
  ): Promise<void> => {
    const response = await fetchWithAuth(`${API_BASE}/users/${userId}/password`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const result = await parseResponseBody<{ error?: string }>(response);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(result, 'Errore nel cambio password'));
    }
  },

  // Aggiorna utente (profilo, firma, ecc.)
  updateUser: async (userId: string, data: { firma?: string; nome?: string; cognome?: string; email?: string; telefono?: string; qualifica?: string }): Promise<{ data?: unknown; success?: boolean; error?: string }> => {
    const response = await fetchWithAuth(`${API_BASE}/users/${userId}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    const result = await parseResponseBody<{ data?: unknown; success?: boolean; error?: string }>(response);
    if (!response.ok) {
      throw new Error(result?.error || 'Errore nell\'aggiornamento');
    }
    return result || {};
  },

  // Impostazioni organizzazione
  getSettings: async (): Promise<AziendaSettings> => {
    const response = await fetchWithAuth(`${API_BASE}/settings`);
    if (!response.ok) {
      throw new Error('Errore nel recupero delle impostazioni');
    }
    const data = await response.json();
    return data;
  },

  updateSettings: async (settings: Partial<AziendaSettings>): Promise<AziendaSettings> => {
    const response = await fetchWithAuth(`${API_BASE}/settings`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(settings),
    });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Errore nell\'aggiornamento delle impostazioni');
    }
    const data = await response.json();
    return data;
  },

  // GDPR - Esporta dati personali (diritto di accesso)
  exportMyData: async (): Promise<unknown> => {
    const response = await fetchWithAuth(`${API_BASE}/gdpr/export`);
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Errore nell\'esportazione');
    }
    return response.json();
  },

  // GDPR - Richiedi cancellazione account (diritto all'oblio)
  deleteMyAccount: async (password: string): Promise<{ success: boolean; message: string }> => {
    const response = await fetchWithAuth(`${API_BASE}/gdpr/delete-account`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
      body: JSON.stringify({ password, confirm: 'ELIMINA' }),
    });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Errore nella cancellazione');
    }
    return response.json();
  },
};
