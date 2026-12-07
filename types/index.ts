import type {
  SiNoNc,
  TipologiaInstallazione,
  TipologiaIntervento,
} from '@/lib/rapportino-constants';

export type { SiNoNc, TipologiaInstallazione, TipologiaIntervento };

export interface Operatore {
  nome: string;
  cognome: string;
  telefono: string;
  email: string;
  qualifica: string;
}

export interface Cliente {
  nome: string;
  cognome: string;
  ragioneSociale?: string;
  via?: string;
  numeroCivico?: string;
  indirizzo?: string;
  citta: string;
  cap?: string;
  provincia?: string;
  telefono: string;
  email?: string;
  partitaIva?: string;
  codiceFiscale?: string;
}

export interface ControlloGaranzia {
  spiegataManutenzione?: SiNoNc;
  impiantoElettrico?: SiNoNc;
  condottoFumi?: SiNoNc;
  installazioneUni10683?: SiNoNc;
  controlloParametri?: SiNoNc;
}

export interface Intervento {
  dataRichiesta?: string;
  data: string;
  ora: string;
  tipologiaIntervento?: TipologiaIntervento;
  tipoStufa: 'pellet' | 'legno';
  marca: string;
  modello: string;
  numeroSerie?: string;
  dataAcquisto?: string;
  rivenditore?: string;
  tipoIntervento?: string;
  motivoChiamata?: string;
  codiceErrore?: string;
  verifiche?: string;
  installazioneEseguitaDa?: string;
  descrizione?: string;
  controlloGaranzia?: ControlloGaranzia;
  presaVisioneCondizioniGaranzia?: boolean;
  tipologiaInstallazione?: TipologiaInstallazione;
  noteInstallazione?: string;
  prossimoIntervento?: string;
  materialiUtilizzati?: string;
  note?: string;
  firmaClientePrivacy?: string;
  firmaOperatore?: string;
  firmaCliente?: string;
}

export interface RapportinoImmagine {
  id: string;
  storageKey: string;
  bucket: string;
  mimeType: string;
  sizeBytes?: number;
  caption?: string;
  archivedAt?: string;
  createdAt: string;
  /** URL API per visualizzazione (solo in risposte API) */
  url?: string;
}

export interface Rapportino {
  id: string;
  operatore: Operatore;
  cliente: Cliente;
  intervento: Intervento;
  dataCreazione: string;
  immagini?: RapportinoImmagine[];
  /** Conteggio foto (risposta API lista) */
  immaginiCount?: number;
}

export interface AziendaSettings {
  logo?: string;
  nomeAzienda?: string;
  darkMode?: boolean;
  indirizzo?: string;
  partitaIva?: string;
}

export interface ClienteAdminOperatore {
  id: string;
  nome: string;
  cognome: string;
  count: number;
}

export interface ClienteAdminRapportino {
  id: string;
  dataIntervento: string;
  tipoStufa: string;
  tipoIntervento: string;
  tipologiaIntervento: string;
  marca: string;
  modello: string;
  operatore: { id: string; nome: string; cognome: string };
}

export interface ClienteAdminStatistiche {
  totale: number;
  pellet: number;
  legno: number;
  ultimoIntervento: string | null;
  primoIntervento: string | null;
  tipiIntervento: Record<string, number>;
  marche: Record<string, number>;
  /** Prossima manutenzione indicata nell'ultimo rapportino (YYYY-MM-DD) */
  prossimoIntervento: string | null;
  /** Stufa dell'ultimo intervento */
  stufaAttuale: { tipo: string; marca: string; modello: string } | null;
}

export interface ClienteAdminDettaglio {
  id: string;
  nome: string;
  cognome: string;
  ragioneSociale: string;
  via: string;
  numeroCivico: string;
  indirizzo: string;
  citta: string;
  cap: string;
  provincia: string;
  telefono: string;
  email: string;
  partitaIva: string;
  codiceFiscale: string;
  dataRegistrazione: string | null;
}

export interface ClienteAdminEntry {
  cliente: ClienteAdminDettaglio;
  rapportini: ClienteAdminRapportino[];
  statistiche: ClienteAdminStatistiche;
  operatori: ClienteAdminOperatore[];
}

export interface ClientiAdminSummary {
  totaleClienti: number;
  totaleRapportini: number;
  totalePellet: number;
  totaleLegno: number;
  clientiConInterventoAnno: number;
  mediaRapportiniPerCliente: number;
  cittaPrincipali: Array<{ citta: string; count: number }>;
  /** Clienti con manutenzione prevista già passata */
  manutenzioniScadute: number;
  /** Clienti con manutenzione nei prossimi 30 giorni */
  manutenzioniProssime30: number;
}

export interface ClientiAdminResponse {
  summary: ClientiAdminSummary;
  clienti: ClienteAdminEntry[];
}

export type StatoInterventoPianificato = 'pianificato' | 'completato' | 'annullato';

export interface InterventoPianificato {
  id: string;
  titolo: string;
  descrizione?: string;
  dataPianificata: string;
  oraPianificata?: string;
  stato: StatoInterventoPianificato;
  cliente?: {
    id: string;
    nome: string;
    cognome: string;
    citta: string;
    telefono: string;
  };
  tecnico?: {
    id: string;
    nome: string;
    cognome: string;
  };
}

export type TipoEventoCalendario = 'pianificato' | 'rapportino' | 'manutenzione';

export interface EventoCalendario {
  id: string;
  tipo: TipoEventoCalendario;
  titolo: string;
  data: string;
  ora?: string;
  cliente?: string;
  tecnico?: string;
  stato?: string;
  descrizione?: string;
  rapportinoId?: string;
  interventoId?: string;
}

export interface TecnicoCaricoLavoro {
  id: string;
  nome: string;
  cognome: string;
  qualifica?: string;
  interventi: InterventoPianificato[];
  totale: number;
}

export type UrgenzaScadenza = 'scaduto' | 'urgente' | 'prossimo' | 'ok';

export interface ScadenzaManutenzione {
  rapportinoId: string;
  dataScadenza: string;
  giorniRimanenti: number;
  urgenza: UrgenzaScadenza;
  notificato: boolean;
  cliente: {
    nome: string;
    cognome: string;
    citta: string;
    telefono: string;
  };
  stufa: {
    tipo: string;
    marca: string;
    modello: string;
  };
  ultimoIntervento: string;
  operatore: {
    nome: string;
    cognome: string;
  };
}

export interface PlannerClienteListItem {
  id: string;
  nome: string;
  cognome: string;
  citta: string;
  telefono: string;
  email?: string;
  indirizzo: string;
  haCoordinate: boolean;
  totaleRapportini: number;
  totaleContatti: number;
  totaleNote: number;
}

export interface ClienteContattoCrm {
  id: string;
  nome: string;
  ruolo?: string;
  telefono?: string;
  email?: string;
  principale: boolean;
  createdAt?: string;
}

export interface ClienteNotaCrm {
  id: string;
  testo: string;
  createdAt: string;
  utenteId?: string;
}

export interface PlannerClienteDettaglio {
  id: string;
  nome: string;
  cognome: string;
  ragioneSociale?: string;
  via?: string;
  numeroCivico?: string;
  indirizzo: string;
  citta: string;
  cap: string;
  provincia?: string;
  telefono: string;
  email?: string;
  partitaIva?: string;
  codiceFiscale?: string;
  lat?: number;
  lng?: number;
  geocodedAt?: string;
  dataRegistrazione?: string;
  contatti: ClienteContattoCrm[];
  note: ClienteNotaCrm[];
  rapportini: Array<{
    id: string;
    dataIntervento: string;
    tipoIntervento: string;
    marca: string;
    modello: string;
    operatore: { nome: string; cognome: string };
  }>;
  interventiPianificati: Array<{
    id: string;
    titolo: string;
    dataPianificata: string;
    stato: string;
  }>;
}

export interface PlannerRouteStop {
  interventoId: string;
  titolo: string;
  clienteId?: string;
  clienteNome?: string;
  indirizzo: string;
  citta: string;
  telefono?: string;
  oraPianificata?: string;
  lat: number;
  lng: number;
}

export interface PlannerPercorso {
  data: string;
  depot: { lat: number; lng: number };
  tecnici: Array<{ id: string; nome: string; cognome: string }>;
  percorso: {
    stops: PlannerRouteStop[];
    distanzaTotaleKm: number;
    durataStimataMin: number;
    senzaCoordinate: number;
  };
  totaleInterventi: number;
  senzaCoordinate: number;
  mapsUrl: string;
}
