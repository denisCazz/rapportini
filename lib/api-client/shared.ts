/** Tipi e helper condivisi dai moduli del client API. */

export const API_BASE = '/api';

// Interfaccia per i filtri rapportini
export interface RapportiniFilters {
  tipoStufa?: 'pellet' | 'legno';
  dataInizio?: string;
  dataFine?: string;
  marca?: string;
  modello?: string;
  clienteId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface ScadenzaDashboard {
  id: string;
  data: string | null;
  cliente: string;
  citta: string;
  telefono: string;
  stufa: string;
  tipoStufa: string;
}

export interface RapportiniSummary {
  total: number;
  pellet: number;
  legno: number;
  /** Interventi con data nel mese corrente */
  thisMonth: number;
  /** Clienti distinti seguiti */
  clienti: number;
  /** Ultimi 6 mesi, mese in formato YYYY-MM */
  monthly: Array<{ month: string; pellet: number; legno: number }>;
  scadenze: {
    prossime30: number;
    scadute: number;
    elenco: ScadenzaDashboard[];
  };
}

export interface AdminStatisticsResponse {
  clienti: Array<{
    cliente: {
      id: string;
      nome: string;
      cognome: string;
      ragioneSociale: string;
      indirizzo: string;
      citta: string;
      cap: string;
      telefono: string;
      email: string;
    };
    rapportini: Array<{
      id: string;
      dataIntervento: string;
      tipoStufa: string;
      tipoIntervento: string;
    }>;
    statistiche: {
      totale: number;
      pellet: number;
      legno: number;
      ultimoIntervento: string | null;
      primoIntervento: string | null;
      tipiIntervento: Record<string, number>;
    };
  }>;
  trendMensile: Array<{ month: string; pellet: number; legno: number }>;
}

// Interfaccia per la risposta paginata
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// Helper per costruire query string
export function buildQueryString(params: object): string {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value));
    }
  });
  const queryString = searchParams.toString();
  return queryString ? `?${queryString}` : '';
}
