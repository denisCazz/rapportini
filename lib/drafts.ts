// Sistema di salvataggio bozze automatico
// Salva le bozze in localStorage per recuperarle in caso di chiusura accidentale

const DRAFTS_KEY = 'rapportino_drafts';
const DELETED_KEY = 'rapportino_deleted';
const MAX_DELETED_ITEMS = 10;
const DELETED_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 ore

export interface RapportinoDraftUiState {
  marcaId?: string;
  modelloId?: string;
  selectedMateriali?: string[];
  showMarcaInput?: boolean;
  showModelloInput?: boolean;
}

/** Payload bozza rapportino: form values + stato UI (marca/modello/materiali) */
export interface RapportinoDraftPayload {
  form: Record<string, unknown>;
  ui?: RapportinoDraftUiState;
}

export interface Draft {
  id: string;
  data: RapportinoDraftPayload | Record<string, unknown>;
  timestamp: number;
  step: number;
  /** Utente proprietario della bozza (isolamento multi-operatore sullo stesso browser) */
  userId?: string;
}

const LEGACY_NEW_RAPPORTINO_DRAFT_KEY = 'rapportino_new';

/** Chiave bozza nuovo rapportino legata all'utente corrente */
export function getNewRapportinoDraftKey(userId: string): string {
  return `rapportino_new_${userId}`;
}

/**
 * Bozza con contenuto reale: superato lo step 1 oppure cliente già inserito.
 * Aprire il form precompila l'operatore e salva una bozza "vuota" che non va proposta.
 */
export function isDraftMeaningful(draft: Pick<Draft, 'data' | 'step'> | null | undefined): boolean {
  if (!draft) return false;
  if ((draft.step || 1) > 1) return true;
  const { form } = parseRapportinoDraftPayload(draft.data);
  const cliente = (form.cliente ?? {}) as Record<string, unknown>;
  return ['nome', 'cognome', 'telefono'].some(
    (k) => typeof cliente[k] === 'string' && (cliente[k] as string).trim() !== ''
  );
}

/** Normalizza bozze vecchie (solo form values) e nuove (form + ui) */
export function parseRapportinoDraftPayload(data: unknown): RapportinoDraftPayload {
  if (data && typeof data === 'object' && 'form' in data) {
    const payload = data as RapportinoDraftPayload;
    return { form: payload.form ?? {}, ui: payload.ui };
  }
  if (data && typeof data === 'object' && 'operatore' in data) {
    return { form: data as Record<string, unknown> };
  }
  return { form: {} };
}

export interface DeletedItem {
  id: string;
  data: unknown;
  deletedAt: number;
}

// Salva una bozza
export function saveDraft(
  draftId: string,
  data: Draft['data'],
  step: number = 0,
  options?: { userId?: string }
): void {
  if (typeof window === 'undefined') return;
  
  try {
    const drafts = getDrafts();
    const draft: Draft = {
      id: draftId,
      data,
      timestamp: Date.now(),
      step,
      ...(options?.userId ? { userId: options.userId } : {}),
    };
    
    // Aggiorna o aggiungi la bozza
    const existingIndex = drafts.findIndex(d => d.id === draftId);
    if (existingIndex >= 0) {
      drafts[existingIndex] = draft;
    } else {
      drafts.push(draft);
    }
    
    // Mantieni solo le ultime 5 bozze
    const sortedDrafts = drafts
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 5);
    
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(sortedDrafts));
  } catch (error) {
    console.error('Errore nel salvataggio della bozza:', error);
  }
}

// Ottieni tutte le bozze
export function getDrafts(): Draft[] {
  if (typeof window === 'undefined') return [];
  
  try {
    const draftsJson = localStorage.getItem(DRAFTS_KEY);
    return draftsJson ? JSON.parse(draftsJson) : [];
  } catch {
    return [];
  }
}

// Ottieni una bozza specifica
export function getDraft(draftId: string): Draft | null {
  const drafts = getDrafts();
  return drafts.find(d => d.id === draftId) || null;
}

/** Bozza visibile solo se appartiene all'utente corrente */
export function getDraftForUser(draftId: string, userId: string | null | undefined): Draft | null {
  if (!userId) return null;

  const draft = getDraft(draftId);
  if (!draft) return null;

  if (draft.userId && draft.userId !== userId) {
    return null;
  }

  // Bozza legacy condivisa tra tutti gli operatori: non ripristinare
  if (!draft.userId && draftId === LEGACY_NEW_RAPPORTINO_DRAFT_KEY) {
    return null;
  }

  return draft;
}

/** Rimuove bozze legacy condivise e bozze di altri utenti */
export function purgeForeignDrafts(userId: string): void {
  if (typeof window === 'undefined') return;

  try {
    const drafts = getDrafts().filter((draft) => {
      if (draft.id === LEGACY_NEW_RAPPORTINO_DRAFT_KEY) return false;
      if (draft.userId && draft.userId !== userId) return false;
      return true;
    });
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
  } catch (error) {
    console.error('Errore nella pulizia bozze:', error);
  }
}

// Elimina una bozza
export function deleteDraft(draftId: string): void {
  if (typeof window === 'undefined') return;
  
  try {
    const drafts = getDrafts().filter(d => d.id !== draftId);
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
  } catch (error) {
    console.error('Errore nell\'eliminazione della bozza:', error);
  }
}

// Elimina tutte le bozze
export function clearDrafts(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(DRAFTS_KEY);
}

// ============================================
// UNDO ELIMINAZIONI
// ============================================

// Salva un elemento eliminato per possibile ripristino
export function saveDeletedItem(id: string, data: unknown): void {
  if (typeof window === 'undefined') return;
  
  try {
    const deleted = getDeletedItems();
    const item: DeletedItem = {
      id,
      data,
      deletedAt: Date.now(),
    };
    
    // Aggiungi in cima
    deleted.unshift(item);
    
    // Mantieni solo gli ultimi N elementi e rimuovi quelli scaduti
    const now = Date.now();
    const validItems = deleted
      .filter(d => now - d.deletedAt < DELETED_EXPIRY_MS)
      .slice(0, MAX_DELETED_ITEMS);
    
    localStorage.setItem(DELETED_KEY, JSON.stringify(validItems));
  } catch (error) {
    console.error('Errore nel salvataggio dell\'elemento eliminato:', error);
  }
}

// Ottieni tutti gli elementi eliminati
export function getDeletedItems(): DeletedItem[] {
  if (typeof window === 'undefined') return [];
  
  try {
    const deletedJson = localStorage.getItem(DELETED_KEY);
    const items: DeletedItem[] = deletedJson ? JSON.parse(deletedJson) : [];
    
    // Filtra elementi scaduti
    const now = Date.now();
    return items.filter(d => now - d.deletedAt < DELETED_EXPIRY_MS);
  } catch {
    return [];
  }
}

// Ottieni l'ultimo elemento eliminato
export function getLastDeletedItem(): DeletedItem | null {
  const items = getDeletedItems();
  return items.length > 0 ? items[0] : null;
}

// Rimuovi un elemento dalla lista degli eliminati (dopo il ripristino)
export function removeDeletedItem(id: string): void {
  if (typeof window === 'undefined') return;
  
  try {
    const deleted = getDeletedItems().filter(d => d.id !== id);
    localStorage.setItem(DELETED_KEY, JSON.stringify(deleted));
  } catch (error) {
    console.error('Errore nella rimozione dell\'elemento eliminato:', error);
  }
}

// Pulisci tutti gli elementi eliminati
export function clearDeletedItems(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(DELETED_KEY);
}

// ============================================
// HOOK HELPERS
// ============================================

// Debounce per salvataggio automatico
export function debounce<A extends unknown[]>(
  func: (...args: A) => unknown,
  wait: number
): (...args: A) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return (...args: A) => {
    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(() => {
      func(...args);
    }, wait);
  };
}

// Genera un ID univoco per le bozze
export function generateDraftId(): string {
  return `draft_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}
