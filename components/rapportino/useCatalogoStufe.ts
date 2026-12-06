'use client';

import { useEffect, useMemo, useState } from 'react';
import type { UseFormSetValue } from 'react-hook-form';
import type { Rapportino } from '@/types';
import type { RapportinoFormValues } from '@/lib/validators/rapportino-form';
import type { RapportinoDraftUiState } from '@/lib/drafts';
import { fetchWithAuth, parseResponseBody } from '@/lib/api';
import {
  getCachedMarche,
  getCachedModelli,
  setCachedMarche,
  setCachedModelli,
} from '@/lib/catalog-cache';

export type Marca = { id: string; nome: string };
export type Modello = { id: string; nome: string; marca_id: string };
export type Materiale = { id: string; nome: string; descrizione?: string; modello_id: string };

interface Options {
  initialRapportino?: Rapportino;
  isOnline: boolean;
  setValue: UseFormSetValue<RapportinoFormValues>;
}

/**
 * Catalogo marche → modelli → materiali per lo step "Intervento".
 *
 * Modelli e materiali sono salvati insieme all'id del genitore che li ha prodotti:
 * cambiando marca/modello la lista "vecchia" sparisce da sola, senza effect che azzerano.
 */
export function useCatalogoStufe({ initialRapportino, isOnline, setValue }: Options) {
  const [marche, setMarche] = useState<Marca[]>(() => getCachedMarche());
  const [modelliState, setModelliState] = useState<{ marcaId: string; list: Modello[] }>({
    marcaId: '',
    list: [],
  });
  const [materialiState, setMaterialiState] = useState<{ modelloId: string; list: Materiale[] }>({
    modelloId: '',
    list: [],
  });
  const [marcaId, setMarcaIdState] = useState('');
  const [modelloId, setModelloIdState] = useState('');
  const [selectedMateriali, setSelectedMateriali] = useState<string[]>([]);
  const [showMarcaInput, setShowMarcaInput] = useState(false);
  const [showModelloInput, setShowModelloInput] = useState(false);
  const [showMaterialeInput, setShowMaterialeInput] = useState(false);
  const [newMaterialeNome, setNewMaterialeNome] = useState('');

  const modelli = useMemo<Modello[]>(() => {
    if (!marcaId) return [];
    return modelliState.marcaId === marcaId ? modelliState.list : getCachedModelli(marcaId);
  }, [marcaId, modelliState]);

  const materiali = useMemo<Materiale[]>(() => {
    if (!modelloId) return [];
    return materialiState.modelloId === modelloId ? materialiState.list : [];
  }, [modelloId, materialiState]);

  // --- Aggiustamenti di stato durante il render (pattern React per "stato derivato da props") ---

  // Offline (nuovo rapportino): marca e modello si scrivono a mano, senza catalogo API
  const [prevOnline, setPrevOnline] = useState<boolean | null>(null);
  if (prevOnline !== isOnline) {
    setPrevOnline(isOnline);
    if (!isOnline && !initialRapportino) {
      setShowMarcaInput(true);
      setShowModelloInput(true);
    }
  }

  // Modifica: preseleziona la marca del rapportino appena il catalogo marche è disponibile
  const initialMarca = initialRapportino?.intervento?.marca?.trim();
  const initialModello = initialRapportino?.intervento?.modello?.trim();
  const [marcaPreselected, setMarcaPreselected] = useState(false);
  if (initialMarca && !marcaPreselected && marche.length > 0) {
    setMarcaPreselected(true);
    const found = marche.find((m) => m.nome.toLowerCase() === initialMarca.toLowerCase());
    if (found) {
      setMarcaIdState(found.id);
      setShowMarcaInput(false);
    } else {
      setShowMarcaInput(true);
      if (initialModello) setShowModelloInput(true);
    }
  }

  // Modifica: preseleziona il modello quando arrivano i modelli della marca
  const [modelloPreselectedFor, setModelloPreselectedFor] = useState('');
  if (initialModello && marcaId && modelloPreselectedFor !== marcaId) {
    if (modelli.length === 0) {
      if (!showModelloInput) setShowModelloInput(true);
    } else {
      setModelloPreselectedFor(marcaId);
      const found = modelli.find((m) => m.nome.toLowerCase() === initialModello.toLowerCase());
      if (found) {
        setModelloIdState(found.id);
        setShowModelloInput(false);
      } else {
        setShowModelloInput(true);
      }
    }
  }

  // --- Caricamenti dall'API (stato aggiornato solo nei callback) ---

  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    fetchWithAuth('/api/marche')
      .then(async (response) => {
        if (!response.ok) return;
        const data = await parseResponseBody<Marca[]>(response);
        if (!cancelled && Array.isArray(data)) {
          setMarche(data);
          setCachedMarche(data);
        }
      })
      .catch((error) => console.error('Errore nel caricamento marche:', error));
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  useEffect(() => {
    if (!marcaId || !isOnline) return;
    let cancelled = false;
    fetchWithAuth(`/api/modelli?marca_id=${encodeURIComponent(marcaId)}`)
      .then(async (response) => {
        if (!response.ok) return;
        const data = await parseResponseBody<Modello[]>(response);
        if (!cancelled && Array.isArray(data)) {
          setModelliState({ marcaId, list: data });
          setCachedModelli(marcaId, data);
        }
      })
      .catch((error) => console.error('Errore nel caricamento modelli:', error));
    return () => {
      cancelled = true;
    };
  }, [marcaId, isOnline]);

  useEffect(() => {
    if (!modelloId) return;
    let cancelled = false;
    fetchWithAuth(`/api/materiali?modello_id=${encodeURIComponent(modelloId)}`)
      .then(async (response) => {
        if (!response.ok) return;
        const data = await parseResponseBody<Materiale[]>(response);
        if (!cancelled && Array.isArray(data)) {
          setMaterialiState({ modelloId, list: data });
        }
      })
      .catch((error) => console.error('Errore nel caricamento materiali:', error));
    return () => {
      cancelled = true;
    };
  }, [modelloId]);

  // --- Setter esposti allo step "Intervento" ---

  /** Cambio marca: senza marca si azzerano modello e materiali scelti. */
  const setMarcaId = (id: string) => {
    setMarcaIdState(id);
    if (!id) {
      setModelloIdState('');
      setSelectedMateriali([]);
      if (!initialRapportino) setValue('intervento.modello', '');
    }
  };

  /** Cambio modello: senza modello si azzerano i materiali scelti. */
  const setModelloId = (id: string) => {
    setModelloIdState(id);
    if (!id) setSelectedMateriali([]);
  };

  const setModelli = (list: Modello[]) => setModelliState({ marcaId, list });
  const setMateriali = (list: Materiale[]) => setMaterialiState({ modelloId, list });

  /** Ripristina lo stato UI salvato in una bozza (setter "grezzi", senza azzeramenti). */
  const applyUiState = (ui?: RapportinoDraftUiState) => {
    if (!ui) return;
    if (ui.marcaId) setMarcaIdState(ui.marcaId);
    if (ui.modelloId) setModelloIdState(ui.modelloId);
    if (ui.selectedMateriali) setSelectedMateriali(ui.selectedMateriali);
    if (ui.showMarcaInput != null) setShowMarcaInput(ui.showMarcaInput);
    if (ui.showModelloInput != null) setShowModelloInput(ui.showModelloInput);
  };

  const resetSelection = () => {
    setMarcaIdState('');
    setModelloIdState('');
    setSelectedMateriali([]);
    setShowMarcaInput(false);
    setShowModelloInput(false);
  };

  return {
    marche,
    modelli,
    materiali,
    marcaId,
    modelloId,
    selectedMateriali,
    showMarcaInput,
    showModelloInput,
    showMaterialeInput,
    newMaterialeNome,
    setMarche,
    setModelli,
    setMateriali,
    setMarcaId,
    setModelloId,
    setSelectedMateriali,
    setShowMarcaInput,
    setShowModelloInput,
    setShowMaterialeInput,
    setNewMaterialeNome,
    applyUiState,
    resetSelection,
  };
}

export type CatalogoStufe = ReturnType<typeof useCatalogoStufe>;
