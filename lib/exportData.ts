import writeXlsxFile from 'write-excel-file/browser';
import { saveAs } from 'file-saver';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import { Rapportino } from '@/types';

interface ExportOptions {
  filename?: string;
  format: 'xlsx' | 'csv';
}

type Cell = string | number | null | undefined;
type TableRow = Record<string, Cell>;

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Neutralizza la CSV/formula injection: celle che iniziano con = + - @ (o tab/CR)
 * vengono interpretate come formule da Excel/LibreOffice.
 */
export function sanitizeSpreadsheetCell(value: Cell): string | number {
  if (typeof value !== 'string') return value ?? '';
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export function toCsv(rows: TableRow[]): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escape = (v: Cell) => {
    const str = String(sanitizeSpreadsheetCell(v ?? ''));
    return /[",\n\r;]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const lines = [headers.map(escape).join(',')];
  for (const row of rows) lines.push(headers.map((h) => escape(row[h])).join(','));
  // BOM per far riconoscere UTF-8 (accenti) a Excel
  return '\uFEFF' + lines.join('\r\n');
}

async function downloadTable(
  rows: TableRow[],
  opts: { filename: string; fileFormat: ExportOptions['format']; sheet: string; widths: number[] }
) {
  const { filename, fileFormat, sheet, widths } = opts;
  if (fileFormat === 'csv') {
    saveAs(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }), `${filename}.csv`);
    return;
  }
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  const sheetData = [
    headers.map((header) => ({ value: header, fontWeight: 'bold' as const })),
    // In xlsx le stringhe restano stringhe (mai formule): niente prefisso, a differenza del CSV
    ...rows.map((row) => headers.map((header) => ({ value: row[header] ?? '' }))),
  ];
  const blob = await writeXlsxFile(sheetData, {
    sheet,
    columns: headers.map((_, i) => ({ width: widths[i] })),
    stickyRowsCount: 1,
  }).toBlob();
  saveAs(new Blob([blob], { type: XLSX_MIME }), `${filename}.xlsx`);
}

// Export rapportini in Excel/CSV
export function exportRapportini(rapportini: Rapportino[], options: ExportOptions) {
  const { filename = `rapportini_${format(new Date(), 'yyyy-MM-dd')}`, format: fileFormat } = options;

  // Prepara i dati per l'export
  const data = rapportini.map((r) => ({
    'ID': r.id,
    'Data Intervento': format(new Date(r.intervento.data), 'dd/MM/yyyy', { locale: it }),
    'Ora': r.intervento.ora,
    'Operatore': `${r.operatore.nome} ${r.operatore.cognome}`,
    'Cliente': `${r.cliente.nome} ${r.cliente.cognome}`,
    'Ragione Sociale': r.cliente.ragioneSociale || '',
    'Indirizzo': r.cliente.indirizzo,
    'Città': r.cliente.citta,
    'CAP': r.cliente.cap,
    'Telefono Cliente': r.cliente.telefono,
    'Email Cliente': r.cliente.email || '',
    'Tipo Stufa': r.intervento.tipoStufa,
    'Marca': r.intervento.marca,
    'Modello': r.intervento.modello,
    'Numero Serie': r.intervento.numeroSerie || '',
    'Tipo Intervento': r.intervento.tipoIntervento,
    'Descrizione': r.intervento.descrizione,
    'Materiali Utilizzati': r.intervento.materialiUtilizzati || '',
    'Note': r.intervento.note || '',
    'Data Creazione': r.dataCreazione ? format(new Date(r.dataCreazione), 'dd/MM/yyyy HH:mm', { locale: it }) : '',
  }));

  return downloadTable(data, {
    filename,
    fileFormat,
    sheet: 'Rapportini',
    widths: [36, 12, 8, 20, 20, 25, 30, 15, 8, 15, 25, 10, 15, 15, 15, 20, 50, 30, 30, 18],
  });
}

// Export statistiche clienti
export interface StatisticheExportRow {
  cliente: {
    nome: string;
    cognome: string;
    ragioneSociale?: string | null;
    citta?: string | null;
    telefono?: string | null;
    email?: string | null;
  };
  statistiche: {
    totale: number;
    pellet: number;
    legno: number;
    primoIntervento?: string | null;
    ultimoIntervento?: string | null;
    tipiIntervento: Record<string, number>;
  };
}

export function exportStatistiche(statistiche: StatisticheExportRow[], options: ExportOptions) {
  const { filename = `statistiche_${format(new Date(), 'yyyy-MM-dd')}`, format: fileFormat } = options;
  // Prepara i dati per l'export
  const data = statistiche.map((s) => ({
    'Cliente': `${s.cliente.nome} ${s.cliente.cognome}`,
    'Ragione Sociale': s.cliente.ragioneSociale || '',
    'Città': s.cliente.citta,
    'Telefono': s.cliente.telefono,
    'Email': s.cliente.email || '',
    'Totale Rapportini': s.statistiche.totale,
    'Stufe Pellet': s.statistiche.pellet,
    'Stufe Legno': s.statistiche.legno,
    'Primo Intervento': s.statistiche.primoIntervento 
      ? format(new Date(s.statistiche.primoIntervento), 'dd/MM/yyyy', { locale: it }) 
      : '',
    'Ultimo Intervento': s.statistiche.ultimoIntervento 
      ? format(new Date(s.statistiche.ultimoIntervento), 'dd/MM/yyyy', { locale: it }) 
      : '',
    'Tipi Intervento': Object.entries(s.statistiche.tipiIntervento)
      .map(([tipo, count]) => `${tipo}: ${count}`)
      .join(', '),
  }));

  return downloadTable(data, {
    filename,
    fileFormat,
    sheet: 'Statistiche',
    widths: [25, 25, 15, 15, 25, 15, 12, 12, 15, 15, 50],
  });
}

// Export anagrafica clienti admin
export function exportClientiAdmin(clienti: Array<{
  cliente: {
    nome: string;
    cognome: string;
    ragioneSociale: string;
    indirizzo: string;
    citta: string;
    cap: string;
    provincia: string;
    telefono: string;
    email: string;
    partitaIva: string;
    codiceFiscale: string;
  };
  statistiche: {
    totale: number;
    pellet: number;
    legno: number;
    primoIntervento: string | null;
    ultimoIntervento: string | null;
    tipiIntervento: Record<string, number>;
  };
  operatori: Array<{ nome: string; cognome: string; count: number }>;
}>, options: ExportOptions) {
  const { filename = `clienti_${format(new Date(), 'yyyy-MM-dd')}`, format: fileFormat } = options;

  const data = clienti.map((entry) => ({
    'Cliente': `${entry.cliente.nome} ${entry.cliente.cognome}`,
    'Ragione Sociale': entry.cliente.ragioneSociale || '',
    'Indirizzo': entry.cliente.indirizzo,
    'Città': entry.cliente.citta,
    'CAP': entry.cliente.cap,
    'Provincia': entry.cliente.provincia || '',
    'Telefono': entry.cliente.telefono,
    'Email': entry.cliente.email || '',
    'P. IVA': entry.cliente.partitaIva || '',
    'Cod. Fiscale': entry.cliente.codiceFiscale || '',
    'Totale Rapportini': entry.statistiche.totale,
    'Stufe Pellet': entry.statistiche.pellet,
    'Stufe Legno': entry.statistiche.legno,
    'Primo Intervento': entry.statistiche.primoIntervento
      ? format(new Date(entry.statistiche.primoIntervento), 'dd/MM/yyyy', { locale: it })
      : '',
    'Ultimo Intervento': entry.statistiche.ultimoIntervento
      ? format(new Date(entry.statistiche.ultimoIntervento), 'dd/MM/yyyy', { locale: it })
      : '',
    'Operatori': entry.operatori.map((o) => `${o.nome} ${o.cognome} (${o.count})`).join(', '),
    'Tipi Intervento': Object.entries(entry.statistiche.tipiIntervento)
      .map(([tipo, count]) => `${tipo}: ${count}`)
      .join(', '),
  }));

  return downloadTable(data, {
    filename,
    fileFormat,
    sheet: 'Clienti',
    widths: [25, 25, 30, 15, 8, 8, 15, 25, 15, 18, 15, 12, 12, 15, 15, 35, 50],
  });
}
