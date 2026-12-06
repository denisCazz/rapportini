'use client';

import { useEffect, useRef, useState } from 'react';
import type { UseFormSetValue } from 'react-hook-form';
import type { Cliente } from '@/types';
import type { RapportinoFormValues } from '@/lib/validators/rapportino-form';
import FormSectionHeader from '@/components/rapportino/FormSectionHeader';
import { fetchWithAuth, parseResponseBody } from '@/lib/api';

interface Props {
  cliente: RapportinoFormValues['cliente'];
  setValue: UseFormSetValue<RapportinoFormValues>;
}

const SEARCH_DEBOUNCE_MS = 500;

/** Step 3: dati cliente, con ricerca dei clienti già presenti per precompilare. */
export default function RapportinoStepCliente({ cliente, setValue }: Props) {
  const clientiListRef = useRef<HTMLDivElement | null>(null);

  const nome = cliente.nome.trim();
  const cognome = cliente.cognome.trim();
  const queryComposta = `${nome} ${cognome}`.trim();
  const hasSearchText = nome.length >= 2 || cognome.length >= 2 || queryComposta.length >= 3;
  const queryKey = hasSearchText ? `${nome}|${cognome}` : '';

  // Risultati legati alla ricerca che li ha prodotti: se il testo cambia, i vecchi spariscono
  const [results, setResults] = useState<{ query: string; list: Cliente[] }>({ query: '', list: [] });
  const [listOpen, setListOpen] = useState(false);
  const clientiEsistenti = queryKey && results.query === queryKey ? results.list : [];
  const isSearchingClienti = Boolean(queryKey) && results.query !== queryKey;
  const showClientiList = listOpen && clientiEsistenti.length > 0;

  // Ricerca clienti esistenti (debounce)
  useEffect(() => {
    if (!queryKey) return;
    let cancelled = false;
    const timeoutId = setTimeout(() => {
      fetchWithAuth(
        `/api/clienti/search?nome=${encodeURIComponent(nome)}&cognome=${encodeURIComponent(cognome)}&q=${encodeURIComponent(queryComposta)}`
      )
        .then(async (response) => {
          const data = response.ok ? await parseResponseBody<Cliente[]>(response) : [];
          if (!cancelled) setResults({ query: queryKey, list: Array.isArray(data) ? data : [] });
        })
        .catch((error) => {
          console.error('Errore nella ricerca clienti:', error);
          if (!cancelled) setResults({ query: queryKey, list: [] });
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [queryKey, nome, cognome, queryComposta]);

  // Chiudi la lista quando si clicca fuori
  useEffect(() => {
    if (!showClientiList) return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.clienti-list-container')) setListOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showClientiList]);

  useEffect(() => {
    if (!showClientiList) return;
    requestAnimationFrame(() => {
      clientiListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, [showClientiList, clientiEsistenti.length]);

  const handleSelectCliente = (c: Cliente) => {
    setValue('cliente', {
      nome: c.nome,
      cognome: c.cognome,
      ragioneSociale: (c.ragioneSociale as string | undefined) || cliente.ragioneSociale || '',
      via: c.via || c.indirizzo || '',
      numeroCivico: c.numeroCivico || '',
      indirizzo: c.indirizzo,
      citta: c.citta,
      cap: c.cap,
      provincia: c.provincia || '',
      telefono: c.telefono,
      email: (c.email as string | undefined) || cliente.email || '',
      partitaIva: (c.partitaIva as string | undefined) || cliente.partitaIva || '',
      codiceFiscale: (c.codiceFiscale as string | undefined) || cliente.codiceFiscale || '',
    });
    setListOpen(false);
  };

  return (
      <div className="space-y-6">
        <FormSectionHeader
          iconClassName="bg-primary/10 text-primary ring-1 ring-inset ring-primary/20"
          icon={
            <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          }
          title="Dati Cliente"
          description="Inserisci le informazioni del cliente per cui viene eseguito l'intervento"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="relative">
            <label className="mb-1.5 block text-sm font-bold text-foreground">
              Nome <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={cliente.nome}
              onChange={(e) => {
                setValue('cliente.nome', e.target.value);
                setListOpen(true);
              }}
              onFocus={() => {
                if (clientiEsistenti.length > 0) {
                  setListOpen(true);
                }
              }}
              className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
              required
            />
            {isSearchingClienti && (
              <div className="absolute right-4 top-10">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary-600"></div>
              </div>
            )}
          </div>
          <div className="relative">
            <label className="mb-1.5 block text-sm font-bold text-foreground">
              Cognome <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={cliente.cognome}
              onChange={(e) => {
                setValue('cliente.cognome', e.target.value);
                setListOpen(true);
              }}
              onFocus={() => {
                if (clientiEsistenti.length > 0) {
                  setListOpen(true);
                }
              }}
              className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
              required
            />
          </div>
        
          {/* Lista clienti esistenti */}
          {showClientiList && (
            <div ref={clientiListRef} className="md:col-span-2 relative z-10 clienti-list-container">
              <div className="mt-2 max-h-48 overflow-y-auto overscroll-contain rounded-md border border-border bg-card shadow-md sm:max-h-64">
                <div className="border-b border-border bg-muted/40 p-3">
                  <p className="flex items-center gap-2 text-xs font-bold text-foreground">
                    <svg className="h-4 w-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Trovati {clientiEsistenti.length} cliente{clientiEsistenti.length > 1 ? 'i' : ''} esistente{clientiEsistenti.length > 1 ? 'i' : ''} - Seleziona per precompilare i dati
                  </p>
                </div>
                <div className="divide-y divide-border">
                  {clientiEsistenti.map((clienteEsistente) => (
                    <button
                      key={clienteEsistente.nome + clienteEsistente.cognome + clienteEsistente.telefono}
                      type="button"
                      onClick={() => handleSelectCliente(clienteEsistente)}
                      className="min-h-11 w-full p-4 text-left transition-colors hover:bg-primary/10"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-bold text-foreground">
                            {clienteEsistente.nome} {clienteEsistente.cognome}
                            {clienteEsistente.ragioneSociale && (
                              <span className="text-sm font-medium text-muted-foreground ml-2">
                                • {clienteEsistente.ragioneSociale}
                              </span>
                            )}
                          </p>
                          <p className="mt-1 text-sm font-medium text-muted-foreground">
                            {clienteEsistente.indirizzo}, {clienteEsistente.citta} ({clienteEsistente.cap})
                          </p>
                          <p className="mt-1 text-sm font-medium text-muted-foreground">
                            📞 {clienteEsistente.telefono}
                            {clienteEsistente.email && ` • ✉️ ${clienteEsistente.email}`}
                          </p>
                        </div>
                        <svg className="w-5 h-5 text-primary-600 dark:text-primary-400 ml-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="border-t border-border bg-muted/40 p-3">
                  <button
                    type="button"
                    onClick={() => setListOpen(false)}
                    className="text-xs font-bold text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Continua con nuovo cliente
                  </button>
                </div>
              </div>
            </div>
          )}
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-sm font-bold text-foreground">
              Ragione Sociale
            </label>
            <input
              type="text"
              value={cliente.ragioneSociale}
              onChange={(e) => setValue('cliente.ragioneSociale', e.target.value)}
              className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-foreground">
              Via <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={cliente.via || ''}
              onChange={(e) => setValue('cliente.via', e.target.value)}
              className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-foreground">
              Numero civico
            </label>
            <input
              type="text"
              value={cliente.numeroCivico || ''}
              onChange={(e) => setValue('cliente.numeroCivico', e.target.value)}
              className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-foreground">
              Località <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={cliente.citta}
              onChange={(e) => setValue('cliente.citta', e.target.value)}
              className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-foreground">
              Provincia
            </label>
            <input
              type="text"
              value={cliente.provincia || ''}
              onChange={(e) => setValue('cliente.provincia', e.target.value)}
              maxLength={2}
              placeholder="Es. MI"
              className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground uppercase"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-foreground">
              Telefono <span className="text-red-500">*</span>
            </label>
            <input
              type="tel"
              value={cliente.telefono}
              onChange={(e) => setValue('cliente.telefono', e.target.value)}
              className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-foreground">
              Email
            </label>
            <input
              type="email"
              value={cliente.email}
              onChange={(e) => setValue('cliente.email', e.target.value)}
              className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-foreground">
              Partita IVA
            </label>
            <input
              type="text"
              value={cliente.partitaIva}
              onChange={(e) => setValue('cliente.partitaIva', e.target.value)}
              className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-bold text-foreground">
              Codice Fiscale
            </label>
            <input
              type="text"
              value={cliente.codiceFiscale}
              onChange={(e) => setValue('cliente.codiceFiscale', e.target.value)}
              className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
            />
          </div>
        </div>
      </div>
  );
}
