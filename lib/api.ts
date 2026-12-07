/**
 * Client delle API REST dell'app.
 * I metodi sono divisi per area in `lib/api-client/*`; qui si espone l'oggetto unico `api`.
 */
import { rapportiniApi } from './api-client/rapportini';
import { adminApi } from './api-client/admin';
import { accountApi } from './api-client/account';
import { moduliApi } from './api-client/moduli';

// Re-export per uso in altri moduli
export { parseResponseBody, fetchWithAuth, getApiErrorMessage } from './api-helpers';
export { getAuthHeaders } from './api-helpers';
export type {
  RapportiniFilters,
  RapportiniSummary,
  ScadenzaDashboard,
  AdminStatisticsResponse,
  PaginatedResponse,
} from './api-client/shared';

export const api = {
  ...rapportiniApi,
  ...adminApi,
  ...accountApi,
  ...moduliApi,
};
