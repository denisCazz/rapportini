'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { ZodError } from 'zod';
import { toast } from 'sonner';
import { Rapportino } from '@/types';
import type { RapportinoImmagine } from '@/types';
import { auth } from '@/lib/auth';
import RapportinoStepIndicator from '@/components/rapportino/RapportinoStepIndicator';
import RapportinoStepOperatore from '@/components/rapportino/steps/RapportinoStepOperatore';
import RapportinoStepTipologia from '@/components/rapportino/steps/RapportinoStepTipologia';
import RapportinoStepCliente from '@/components/rapportino/steps/RapportinoStepCliente';
import RapportinoStepIntervento from '@/components/rapportino/steps/RapportinoStepIntervento';
import RapportinoStepFirme from '@/components/rapportino/steps/RapportinoStepFirme';
import RapportinoImageUpload, { type PendingImage } from '@/components/rapportino/RapportinoImageUpload';
import RapportinoDraftBanner from '@/components/rapportino/RapportinoDraftBanner';
import RapportinoFormFooter from '@/components/rapportino/RapportinoFormFooter';
import { useCatalogoStufe, type Marca, type Modello } from '@/components/rapportino/useCatalogoStufe';
import { api } from '@/lib/api';
import { buildClienteIndirizzo } from '@/lib/rapportino-db';
import { normalizeFirmaDataUrl } from '@/lib/signature';
import { Card } from '@/components/ui/card';
import {
  getDefaultRapportinoFormValues,
  rapportinoFormValuesSchema,
  rapportinoStep1Schema,
  rapportinoStep2Schema,
  rapportinoStep3Schema,
  rapportinoStep4Schema,
  rapportinoStep5Schema,
  RAPPORTINO_FORM_STEPS,
  formatRapportinoValidationError,
  getRapportinoIssueStep,
  type RapportinoFormValues,
} from '@/lib/validators/rapportino-form';
import {
  saveDraft,
  getDraftForUser,
  deleteDraft,
  debounce,
  parseRapportinoDraftPayload,
  getNewRapportinoDraftKey,
  purgeForeignDrafts,
  isDraftMeaningful,
  type RapportinoDraftUiState,
} from '@/lib/drafts';
import { usePWA } from '@/lib/pwa-context';

interface RapportinoFormProps {
  initialRapportino?: Rapportino;
  prefillInterventoId?: string;
  prefillMateriale?: string;
  /** Riprende subito la bozza salvata (link "Continua" dalla pagina Rapportini) */
  autoResumeDraft?: boolean;
  onSave: (
    rapportino: Rapportino,
    options?: { pendingImages?: File[] }
  ) => void | Promise<void | 'offline' | 'online'>;
  onCancel: () => void;
}

const LEGACY_NEW_RAPPORTINO_DRAFT_KEY = 'rapportino_new';
const TOTAL_STEPS = RAPPORTINO_FORM_STEPS;

function syncMarcaModelloFromNames(
  marcaNome: string | undefined,
  modelloNome: string | undefined,
  marche: Marca[],
  modelli: Modello[]
): RapportinoDraftUiState {
  const ui: RapportinoDraftUiState = {};
  if (!marcaNome?.trim()) return ui;

  const foundMarca = marche.find((m) => m.nome.toLowerCase() === marcaNome.trim().toLowerCase());
  if (foundMarca) {
    ui.marcaId = foundMarca.id;
    ui.showMarcaInput = false;
    if (modelloNome?.trim()) {
      const foundModello = modelli.find(
        (m) => m.marca_id === foundMarca.id && m.nome.toLowerCase() === modelloNome.trim().toLowerCase()
      );
      if (foundModello) {
        ui.modelloId = foundModello.id;
        ui.showModelloInput = false;
      } else {
        ui.showModelloInput = true;
      }
    }
  } else {
    ui.showMarcaInput = true;
    if (modelloNome?.trim()) ui.showModelloInput = true;
  }
  return ui;
}

export default function RapportinoForm({
  initialRapportino,
  prefillInterventoId,
  prefillMateriale,
  autoResumeDraft = false,
  onSave,
  onCancel,
}: RapportinoFormProps) {
  const currentUser = auth.getUser();
  const newRapportinoDraftKey = currentUser
    ? getNewRapportinoDraftKey(currentUser.id)
    : LEGACY_NEW_RAPPORTINO_DRAFT_KEY;

  const [step, setStep] = useState(1);
  const [maxReachableStep, setMaxReachableStep] = useState(1);
  // Chiave della bozza fissata al montaggio (nuovo rapportino o modifica)
  const [draftId] = useState(() =>
    initialRapportino ? `edit_${initialRapportino.id}` : newRapportinoDraftKey
  );
  const [pendingDraft, setPendingDraft] = useState<ReturnType<typeof getDraftForUser> | null>(() => {
    if (initialRapportino || prefillInterventoId || typeof window === 'undefined') return null;
    const user = auth.getUser();
    if (!user) return null;
    purgeForeignDrafts(user.id);
    deleteDraft(LEGACY_NEW_RAPPORTINO_DRAFT_KEY);
    const draft = getDraftForUser(getNewRapportinoDraftKey(user.id), user.id);
    return isDraftMeaningful(draft) ? draft : null;
  });
  const [draftResolved, setDraftResolved] = useState(() => {
    if (initialRapportino || prefillInterventoId) return true;
    if (typeof window === 'undefined') return true;
    const user = auth.getUser();
    if (!user) return true;
    return !isDraftMeaningful(getDraftForUser(getNewRapportinoDraftKey(user.id), user.id));
  });
  const [operatoreFirmaFromProfile, setOperatoreFirmaFromProfile] = useState(false);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [existingImages, setExistingImages] = useState<RapportinoImmagine[]>([]);
  const {
    register,
    setValue,
    getValues,
    reset,
    setFocus,
    control,
    subscribe,
    handleSubmit: submitWithRhf,
  } = useForm<RapportinoFormValues>({
    defaultValues: getDefaultRapportinoFormValues(initialRapportino),
    shouldUnregister: false,
  });

  const cliente = useWatch({ control, name: 'cliente' });
  const intervento = useWatch({ control, name: 'intervento' });

  const { isOnline } = usePWA();
  const catalogo = useCatalogoStufe({ initialRapportino, isOnline, setValue });
  const {
    marche,
    modelli,
    materiali,
    marcaId,
    modelloId,
    selectedMateriali,
    showMarcaInput,
    showModelloInput,
    applyUiState: applyDraftUiState,
  } = catalogo;

  useEffect(() => {
    reset(getDefaultRapportinoFormValues(initialRapportino));
  }, [initialRapportino, reset]);

  useEffect(() => {
    if (!initialRapportino?.id) return;
    let cancelled = false;
    api
      .getRapportinoImmagini(initialRapportino.id)
      .then((imgs) => {
        if (!cancelled) setExistingImages(imgs);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialRapportino?.id]);

  const applyOperatoreFirma = useCallback(
    (firma: string) => {
      const normalized = normalizeFirmaDataUrl(firma);
      if (!normalized) return;
      const current = getValues('intervento.firmaOperatore');
      if (!current?.trim()) {
        setValue('intervento.firmaOperatore', normalized, {
          shouldDirty: false,
          shouldTouch: true,
          shouldValidate: true,
        });
        setOperatoreFirmaFromProfile(true);
      }
    },
    [getValues, setValue]
  );

  /**
   * Dati operatore e firma: prima dal profilo locale, poi dall'API.
   * Lo stato React si aggiorna solo nei callback della promise.
   */
  const loadOperatoreProfile = useCallback(() => {
    const user = auth.getUser();
    if (!user) return Promise.resolve();

    const current = getValues('operatore');
    setValue('operatore', {
      nome: current.nome?.trim() || user.nome || '',
      cognome: current.cognome?.trim() || user.cognome || '',
      telefono: current.telefono?.trim() || user.telefono || '',
      email: current.email?.trim() || user.email || '',
      qualifica: current.qualifica?.trim() || user.qualifica || '',
    });

    return Promise.resolve()
      .then(() => {
        if (user.firma) applyOperatoreFirma(user.firma);
        return api.getUserProfile(user.id);
      })
      .then((profile) => {
        const refreshed = getValues('operatore');
        setValue('operatore', {
          nome: refreshed.nome?.trim() || profile.nome || '',
          cognome: refreshed.cognome?.trim() || profile.cognome || '',
          telefono: refreshed.telefono?.trim() || profile.telefono || '',
          email: refreshed.email?.trim() || profile.email || '',
          qualifica: refreshed.qualifica?.trim() || profile.qualifica || '',
        });
        if (profile.firma) {
          applyOperatoreFirma(profile.firma);
          auth.updateUser({ ...user, firma: normalizeFirmaDataUrl(profile.firma) });
        }
      })
      .catch(() => {
        // Profilo locale sufficiente se API non disponibile
      });
  }, [applyOperatoreFirma, getValues, setValue]);

  // Carica dati operatore + firma salvata (profilo / API) — solo se non c'è bozza in sospeso
  useEffect(() => {
    if (initialRapportino || !draftResolved) return;
    void loadOperatoreProfile();
  }, [initialRapportino, draftResolved, loadOperatoreProfile]);

  // All'ultimo step, riproponi la firma del profilo se ancora vuota
  useEffect(() => {
    if (initialRapportino || !draftResolved || step !== TOTAL_STEPS) return;
    void loadOperatoreProfile();
  }, [initialRapportino, draftResolved, step, loadOperatoreProfile]);

  // Precarica dati da intervento pianificato (cliente, data, motivo).
  // Con un intervento da precaricare la bozza non viene proposta (vedi stato iniziale).
  useEffect(() => {
    if (!prefillInterventoId || initialRapportino) return;

    deleteDraft(newRapportinoDraftKey);
    let cancelled = false;

    api
      .getInterventoPianificatoPrefill(prefillInterventoId)
      .then(({ prefill, titolo }) => {
        if (cancelled) return;
        if (prefill.cliente) {
          for (const [key, value] of Object.entries(prefill.cliente)) {
            setValue(`cliente.${key}` as `cliente.${keyof RapportinoFormValues['cliente'] & string}`, value, {
              shouldDirty: false,
            });
          }
        }
        if (prefill.intervento) {
          for (const [key, value] of Object.entries(prefill.intervento)) {
            setValue(`intervento.${key}` as `intervento.${keyof RapportinoFormValues['intervento'] & string}`, value, {
              shouldDirty: false,
            });
          }
        }
        toast.success(`Dati precaricati da "${titolo}"`);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : 'Errore nel precaricamento');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [prefillInterventoId, initialRapportino, setValue, newRapportinoDraftKey]);

  // Precarica materiale da magazzino (link "Usa nel rapportino")
  const materialePrefilledRef = useRef(false);
  useEffect(() => {
    if (!prefillMateriale || initialRapportino || materialePrefilledRef.current) return;
    materialePrefilledRef.current = true;
    const current = getValues('intervento.materialiUtilizzati') || '';
    const next = current.trim()
      ? `${current.trim()}; ${prefillMateriale}`
      : prefillMateriale;
    setValue('intervento.materialiUtilizzati', next, { shouldDirty: true });
    toast.success(`Materiale aggiunto: ${prefillMateriale}`);
  }, [prefillMateriale, initialRapportino, getValues, setValue]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  const buildDraftPayload = useCallback(
    () => ({
      form: getValues(),
      ui: {
        marcaId: marcaId || undefined,
        modelloId: modelloId || undefined,
        selectedMateriali,
        showMarcaInput,
        showModelloInput,
      } satisfies RapportinoDraftUiState,
    }),
    [getValues, marcaId, modelloId, selectedMateriali, showMarcaInput, showModelloInput]
  );

  const persistDraft = useMemo(
    () =>
      debounce(() => {
        if (initialRapportino || !draftResolved) return;
        const userId = auth.getUser()?.id;
        saveDraft(
          draftId,
          buildDraftPayload(),
          step,
          userId ? { userId } : undefined
        );
      }, 2000),
    [initialRapportino, draftResolved, buildDraftPayload, step, draftId]
  );

  // Salvataggio bozza (debounce) a ogni modifica dei valori del form
  useEffect(() => {
    if (initialRapportino || !draftResolved) return;
    return subscribe({ formState: { values: true }, callback: () => persistDraft() });
  }, [subscribe, persistDraft, initialRapportino, draftResolved]);

  useEffect(() => {
    if (initialRapportino || !draftResolved) return;
    const userId = auth.getUser()?.id;
    saveDraft(
      draftId,
      buildDraftPayload(),
      step,
      userId ? { userId } : undefined
    );
  }, [step, initialRapportino, draftResolved, buildDraftPayload, draftId]);

  const goToStep = useCallback(
    (target: number) => {
      if (target < step || target <= maxReachableStep) {
        setStep(target);
      }
    },
    [step, maxReachableStep]
  );

  const resumeDraft = () => {
    if (!pendingDraft) return;

    const { form: rawForm, ui } = parseRapportinoDraftPayload(pendingDraft.data);
    const defaults = getDefaultRapportinoFormValues();
    const draftData: RapportinoFormValues = {
      operatore: { ...defaults.operatore, ...(rawForm.operatore as RapportinoFormValues['operatore'] | undefined) },
      cliente: { ...defaults.cliente, ...(rawForm.cliente as RapportinoFormValues['cliente'] | undefined) },
      intervento: { ...defaults.intervento, ...(rawForm.intervento as RapportinoFormValues['intervento'] | undefined) },
    };

    const draftStep = Math.min(Math.max(pendingDraft.step || 1, 1), TOTAL_STEPS);

    reset(draftData);
    setStep(draftStep);
    setMaxReachableStep(draftStep);
    applyDraftUiState(ui);

    // Bozze vecchie senza ui: ripristina marca/modello dai nomi salvati
    if (!ui?.marcaId && draftData.intervento.marca && marche.length > 0) {
      applyDraftUiState(
        syncMarcaModelloFromNames(draftData.intervento.marca, draftData.intervento.modello, marche, modelli)
      );
    }

    setOperatoreFirmaFromProfile(false);
    setPendingDraft(null);
    setDraftResolved(true);
    void loadOperatoreProfile();
    toast.success(`Bozza ripristinata — step ${draftStep} di ${TOTAL_STEPS}`);
  };

  // "Continua" da Bozze: riprendi senza passare dal banner (una volta sola)
  const resumeDraftRef = useRef(resumeDraft);
  useEffect(() => {
    resumeDraftRef.current = resumeDraft;
  });
  const autoResumedRef = useRef(false);
  useEffect(() => {
    if (!autoResumeDraft || autoResumedRef.current || !pendingDraft) return;
    autoResumedRef.current = true;
    queueMicrotask(() => resumeDraftRef.current());
  }, [autoResumeDraft, pendingDraft]);

  const discardDraft = () => {
    deleteDraft(newRapportinoDraftKey);
    setPendingDraft(null);
    setDraftResolved(true);
    reset(getDefaultRapportinoFormValues());
    setStep(1);
    setMaxReachableStep(1);
    catalogo.resetSelection();
    void loadOperatoreProfile();
    toast.message('Bozza scartata');
  };

  // Dopo ripristino bozza: allinea marca/modello quando il catalogo è caricato
  // (aggiustamento di stato durante il render, una volta per versione del catalogo)
  const [catalogSyncedFor, setCatalogSyncedFor] = useState<{ marche: Marca[]; modelli: Modello[] } | null>(null);
  if (
    draftResolved &&
    !initialRapportino &&
    !pendingDraft &&
    !marcaId &&
    marche.length > 0 &&
    (catalogSyncedFor?.marche !== marche || catalogSyncedFor?.modelli !== modelli)
  ) {
    setCatalogSyncedFor({ marche, modelli });
    const marcaNome = getValues('intervento.marca')?.trim();
    if (marcaNome) {
      const synced = syncMarcaModelloFromNames(marcaNome, getValues('intervento.modello')?.trim(), marche, modelli);
      if (synced.marcaId || synced.showMarcaInput) applyDraftUiState(synced);
    }
  }

  const focusFirstIssue = (error: ZodError) => {
    const path = error.issues[0]?.path;
    if (!path || path.length === 0) return;
    const name = path.map((p) => String(p)).join('.');
    try {
      setFocus(name as Parameters<typeof setFocus>[0], { shouldSelect: true });
    } catch {
      /* campo non registrabile (componente custom): scroll manuale sotto */
    }
    if (typeof document !== 'undefined') {
      requestAnimationFrame(() => {
        const el = document.querySelector(
          `[name="${name}"], [data-field="${name}"]`
        ) as HTMLElement | null;
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  };

  const handleStepError = (error: ZodError) => {
    const issueStep = getRapportinoIssueStep(error.issues[0]?.path ?? []);
    if (issueStep > 0) {
      setStep(issueStep);
    }
    toast.error(formatRapportinoValidationError(error));
    focusFirstIssue(error);
  };

  const buildValidationValues = useCallback(
    (values: RapportinoFormValues): RapportinoFormValues => {
      const materialiSelezionati = selectedMateriali
        .map((id) => materiali.find((m) => m.id === id)?.nome ?? null)
        .filter(Boolean)
        .join(', ');

      const materialiFinali = [materialiSelezionati, values.intervento.materialiUtilizzati || '']
        .filter(Boolean)
        .join('; ');

      const marca =
        values.intervento.marca?.trim() ||
        marche.find((m) => m.id === marcaId)?.nome ||
        '';
      const modello =
        values.intervento.modello?.trim() ||
        modelli.find((m) => m.id === modelloId)?.nome ||
        '';

      return {
        ...values,
        intervento: {
          ...values.intervento,
          marca,
          modello,
          materialiUtilizzati: materialiFinali || values.intervento.materialiUtilizzati,
        },
      };
    },
    [marche, marcaId, materiali, modelli, modelloId, selectedMateriali]
  );

  const validateFullForm = (values: RapportinoFormValues) =>
    rapportinoFormValuesSchema.safeParse(buildValidationValues(values));

  const validateStep = (): boolean => {
    const v = getValues();
    const schema =
      step === 1 ? rapportinoStep1Schema
      : step === 2 ? rapportinoStep2Schema
      : step === 3 ? rapportinoStep3Schema
      : step === 4 ? rapportinoStep4Schema
      : step === 5 ? rapportinoStep5Schema
      : null;
    if (!schema) return false;

    const payload =
      step === 5
        ? {
            intervento: {
              prossimoIntervento: v.intervento.prossimoIntervento ?? '',
              firmaClientePrivacy: v.intervento.firmaClientePrivacy ?? '',
              firmaOperatore: v.intervento.firmaOperatore ?? '',
              firmaCliente: v.intervento.firmaCliente ?? '',
            },
          }
        : v;

    const r = schema.safeParse(payload);
    if (!r.success) handleStepError(r.error);
    return r.success;
  };

  const onSaveValid = async (values: RapportinoFormValues): Promise<'offline' | 'online' | false> => {
    const fullCheck = validateFullForm(values);
    if (!fullCheck.success) {
      handleStepError(fullCheck.error);
      return false;
    }

    const clienteSalvato = {
      ...fullCheck.data.cliente,
      indirizzo: buildClienteIndirizzo(fullCheck.data.cliente),
    };

    const rapportino: Rapportino = {
      id: initialRapportino?.id ?? `rapp_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
      operatore: fullCheck.data.operatore,
      cliente: clienteSalvato,
      intervento: {
        ...fullCheck.data.intervento,
        descrizione:
          fullCheck.data.intervento.motivoChiamata ||
          fullCheck.data.intervento.descrizione ||
          '',
        materialiUtilizzati: fullCheck.data.intervento.materialiUtilizzati || undefined,
      },
      dataCreazione: initialRapportino?.dataCreazione ?? new Date().toISOString(),
    };

    deleteDraft(draftId);
    const files = pendingImages.map((p) => p.file);
    const result = await onSave(rapportino, files.length ? { pendingImages: files } : undefined);
    return result === 'offline' ? 'offline' : 'online';
  };

  const handleConfirmSave = () => {
    const fullCheck = validateFullForm(getValues());
    if (!fullCheck.success) {
      handleStepError(fullCheck.error);
      return;
    }

    const toastId = toast.loading('Salvataggio rapportino…');
    submitWithRhf(async (values) => {
      try {
        const result = await onSaveValid(values);
        if (result === false) {
          toast.dismiss(toastId);
          return;
        }
        if (result === 'offline') {
          toast.success('Rapportino salvato in locale. Verrà inviato alla riconnessione.', { id: toastId });
          return;
        }
        toast.success('Rapportino salvato', { id: toastId });
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Errore nel salvataggio', { id: toastId });
      }
    })();
  };

  const handleNextStep = () => {
    if (!validateStep()) return;
    const next = step + 1;
    setStep(next);
    setMaxReachableStep((prev) => Math.max(prev, next));
  };

  return (
    <Card className="mb-8 p-4 sm:p-6">
      <div className="mb-6 sm:mb-8">
        <div className="flex items-start justify-between gap-3 mb-5 sm:mb-6">
          {/* Su mobile il titolo è già nella barra in alto */}
          <div className="hidden min-w-0 flex-1 sm:block">
            <h2 className="mb-1 font-heading text-xl font-bold tracking-tight text-foreground sm:text-3xl">{initialRapportino ? 'Modifica Rapportino' : 'Nuovo Rapportino'}</h2>
            <p className="text-sm text-muted-foreground font-medium">Compila tutti i campi obbligatori per creare un nuovo rapportino</p>
          </div>
          <p className="flex-1 text-sm text-muted-foreground sm:hidden">I campi con * sono obbligatori</p>
          <button
            onClick={onCancel}
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md p-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Chiudi"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <RapportinoStepIndicator
          step={step}
          maxReachableStep={maxReachableStep}
          onStepClick={goToStep}
        />
      </div>

      {!initialRapportino && pendingDraft && (
        <RapportinoDraftBanner
          step={pendingDraft.step || 1}
          totalSteps={TOTAL_STEPS}
          onResume={resumeDraft}
          onDiscard={discardDraft}
        />
      )}

      {step === 1 && <RapportinoStepOperatore register={register} />}

      {step === 2 && (
        <RapportinoStepTipologia intervento={intervento} setValue={setValue} />
      )}

      {step === 3 && <RapportinoStepCliente cliente={cliente} setValue={setValue} />}

      {step === 4 && (
        <>
          <RapportinoStepIntervento
            intervento={intervento}
            setValue={setValue}
            marche={catalogo.marche}
            modelli={catalogo.modelli}
            materiali={catalogo.materiali}
            marcaId={catalogo.marcaId}
            modelloId={catalogo.modelloId}
            showMarcaInput={catalogo.showMarcaInput}
            showModelloInput={catalogo.showModelloInput}
            selectedMateriali={catalogo.selectedMateriali}
            showMaterialeInput={catalogo.showMaterialeInput}
            newMaterialeNome={catalogo.newMaterialeNome}
            setMarcaId={catalogo.setMarcaId}
            setModelloId={catalogo.setModelloId}
            setShowMarcaInput={catalogo.setShowMarcaInput}
            setShowModelloInput={catalogo.setShowModelloInput}
            setMarche={catalogo.setMarche}
            setModelli={catalogo.setModelli}
            setMateriali={catalogo.setMateriali}
            setSelectedMateriali={catalogo.setSelectedMateriali}
            setShowMaterialeInput={catalogo.setShowMaterialeInput}
            setNewMaterialeNome={catalogo.setNewMaterialeNome}
          />
          <div className="mt-6">
            <RapportinoImageUpload
              rapportinoId={initialRapportino?.id}
              pendingImages={pendingImages}
              onPendingImagesChange={setPendingImages}
              existingImages={existingImages}
              onExistingImagesChange={setExistingImages}
            />
          </div>
        </>
      )}

      {step === 5 && (
        <RapportinoStepFirme
          intervento={intervento}
          control={control}
          operatoreFirmaFromProfile={operatoreFirmaFromProfile}
          setOperatoreFirmaFromProfile={setOperatoreFirmaFromProfile}
          setValue={setValue}
        />
      )}

      <RapportinoFormFooter
        step={step}
        totalSteps={TOTAL_STEPS}
        onBack={() => step > 1 && setStep(step - 1)}
        onNext={handleNextStep}
        onSave={handleConfirmSave}
      />
    </Card>
  );
}
