'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { auth } from '@/lib/auth';
import { useAuthGuard } from '@/lib/use-auth-guard';
import { useStoredSettings } from '@/lib/use-stored-settings';
import { fetchWithAuth, parseResponseBody } from '@/lib/api-helpers';
import SidebarLayout from '@/components/SidebarLayout';
import PageLoader from '@/components/ui/PageLoader';
import ErrorBanner from '@/components/ui/ErrorBanner';
import { Button } from '@/components/ui/button';
import CatDipendentiPanel from '@/components/admin/CatDipendentiPanel';
import { cn } from '@/lib/utils';
import { Building2, Link as LinkIcon, Plus, Users } from 'lucide-react';

interface CatRow {
  org_id: string;
  ragione_sociale: string | null;
  partita_iva: string | null;
  indirizzo: string | null;
  codice_fiscale: string | null;
  pec: string | null;
  codice_destinatario_sdi: string | null;
  stato: 'in_attesa' | 'attivo' | 'sospeso';
  stato_label: string;
  operatori_attivi: number;
  dipendenti?: number;
  admin_cat: {
    nome: string;
    cognome: string;
    username: string;
    email: string | null;
    telefono: string | null;
  } | null;
  invite_url: string | null;
  created_at: string | null;
}

interface CatsResponse {
  data?: CatRow[];
  meta?: { total: number; in_attesa: number };
  error?: string;
}

function statoBadgeClass(stato: CatRow['stato']): string {
  if (stato === 'attivo') return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
  if (stato === 'in_attesa') return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300';
  return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
}

async function fetchCats(): Promise<{ cats: CatRow[]; pendingCount: number }> {
  const response = await fetchWithAuth('/api/admin/cats');
  const data = await parseResponseBody<CatsResponse>(response);
  if (!response.ok) {
    throw new Error(data?.error || 'Errore nel caricamento');
  }
  return { cats: data?.data || [], pendingCount: data?.meta?.in_attesa ?? 0 };
}

export default function AdminCatsPage() {
  const router = useRouter();
  const authorized = useAuthGuard('platformAdmin');
  const settings = useStoredSettings();
  const [cats, setCats] = useState<CatRow[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingOrgId, setUpdatingOrgId] = useState<string | null>(null);
  const [editingCat, setEditingCat] = useState<CatRow | null>(null);
  const [editForm, setEditForm] = useState({
    ragione_sociale: '',
    indirizzo: '',
    codice_fiscale: '',
    pec: '',
    codice_destinatario_sdi: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [panelCat, setPanelCat] = useState<CatRow | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({ ragione_sociale: '', partita_iva: '', indirizzo: '', pec: '' });
  // setState solo nei callback della promise: niente aggiornamenti sincroni nell'effect
  const loadData = useCallback(
    () =>
      fetchCats()
        .then((result) => {
          setCats(result.cats);
          setPendingCount(result.pendingCount);
          setError(null);
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : 'Errore nel caricamento');
        })
        .finally(() => setLoading(false)),
    []
  );

  const reloadData = () => {
    setLoading(true);
    setError(null);
    void loadData();
  };

  useEffect(() => {
    if (authorized) void loadData();
  }, [authorized, loadData]);

  const openEditModal = (cat: CatRow) => {
    setEditingCat(cat);
    setEditForm({
      ragione_sociale: cat.ragione_sociale || '',
      indirizzo: cat.indirizzo || '',
      codice_fiscale: cat.codice_fiscale || '',
      pec: cat.pec || '',
      codice_destinatario_sdi: cat.codice_destinatario_sdi || '',
    });
  };

  const closeEditModal = () => {
    setEditingCat(null);
    setSavingEdit(false);
  };

  const saveCatDetails = async (event: FormEvent) => {
    event.preventDefault();
    if (!editingCat) return;

    setSavingEdit(true);
    try {
      const response = await fetchWithAuth('/api/admin/cats', {
        method: 'PATCH',
        body: JSON.stringify({
          org_id: editingCat.org_id,
          ragione_sociale: editForm.ragione_sociale,
          indirizzo: editForm.indirizzo,
          codice_fiscale: editForm.codice_fiscale,
          pec: editForm.pec,
          codice_destinatario_sdi: editForm.codice_destinatario_sdi,
        }),
      });
      const data = await parseResponseBody<{
        error?: string;
        data?: {
          ragione_sociale: string | null;
          indirizzo: string | null;
          codice_fiscale: string | null;
          pec: string | null;
          codice_destinatario_sdi: string | null;
        };
      }>(response);
      if (!response.ok) {
        throw new Error(data?.error || 'Errore nell\'aggiornamento');
      }

      const updated = data?.data;
      setCats((prev) =>
        prev.map((cat) =>
          cat.org_id === editingCat.org_id
            ? {
                ...cat,
                ragione_sociale: updated?.ragione_sociale ?? editForm.ragione_sociale,
                indirizzo: updated?.indirizzo ?? editForm.indirizzo,
                codice_fiscale: updated?.codice_fiscale ?? editForm.codice_fiscale,
                pec: updated?.pec ?? editForm.pec,
                codice_destinatario_sdi:
                  updated?.codice_destinatario_sdi ?? editForm.codice_destinatario_sdi,
              }
            : cat
        )
      );
      toast.success('Dati CAT aggiornati');
      closeEditModal();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Errore nell\'aggiornamento');
    } finally {
      setSavingEdit(false);
    }
  };

  const updateStato = async (orgId: string, stato: CatRow['stato']) => {
    setUpdatingOrgId(orgId);
    try {
      const response = await fetchWithAuth('/api/admin/cats', {
        method: 'PATCH',
        body: JSON.stringify({ org_id: orgId, stato }),
      });
      const data = await parseResponseBody<{ error?: string }>(response);
      if (!response.ok) {
        throw new Error(data?.error || 'Errore nell\'aggiornamento');
      }

      setCats((prev) =>
        prev.map((cat) =>
          cat.org_id === orgId
            ? {
                ...cat,
                stato,
                stato_label:
                  stato === 'attivo'
                    ? 'Attivo'
                    : stato === 'in_attesa'
                      ? 'In attesa di approvazione'
                      : 'Sospeso',
              }
            : cat
        )
      );
      setPendingCount((prev) => {
        const cat = cats.find((c) => c.org_id === orgId);
        let count = prev;
        if (cat?.stato === 'in_attesa' && stato !== 'in_attesa') count -= 1;
        if (cat?.stato !== 'in_attesa' && stato === 'in_attesa') count += 1;
        return Math.max(0, count);
      });

      toast.success(
        stato === 'attivo'
          ? 'CAT approvato'
          : stato === 'sospeso'
            ? 'CAT sospeso'
            : 'Stato aggiornato'
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Errore nell\'aggiornamento');
    } finally {
      setUpdatingOrgId(null);
    }
  };

  const createCat = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    try {
      const response = await fetchWithAuth('/api/admin/cats', {
        method: 'POST',
        body: JSON.stringify(createForm),
      });
      const data = await parseResponseBody<{ error?: string }>(response);
      if (!response.ok) throw new Error(data?.error || 'Creazione non riuscita');
      toast.success(`CAT "${createForm.ragione_sociale}" creato`);
      setShowCreate(false);
      setCreateForm({ ragione_sociale: '', partita_iva: '', indirizzo: '', pec: '' });
      void loadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Creazione non riuscita');
    } finally {
      setCreating(false);
    }
  };

  const handleLogout = async () => {
    await auth.logout();
    router.push('/login');
  };

  const inputClass =
    'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/40';

  return (
    <SidebarLayout
      settings={settings}
      pageTitle="Gestione CAT"
      pageSubtitle="Approva, sospendi e monitora i Centri Assistenza Tecnica"
      onLogout={handleLogout}
    >
      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorBanner message={error} onRetry={reloadData} />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground">Centri Assistenza Tecnica</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Crea i CAT, approva le richieste e collega i dipendenti a ciascun centro.
              </p>
            </div>
            <Button className="gap-2" onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4" />
              Nuovo CAT
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'CAT totali', value: cats.length },
              { label: 'Attivi', value: cats.filter((c) => c.stato === 'attivo').length },
              { label: 'In attesa', value: pendingCount, highlight: pendingCount > 0 },
              { label: 'Dipendenti nei CAT', value: cats.reduce((sum, c) => sum + (c.dipendenti ?? 0), 0) },
            ].map((k) => (
              <div key={k.label} className={cn('rounded-xl border bg-card p-4', k.highlight ? 'border-primary/40' : 'border-border')}>
                <p className="text-xs font-medium text-muted-foreground">{k.label}</p>
                <p className={cn('mt-1 font-heading text-2xl font-bold', k.highlight ? 'text-primary' : 'text-foreground')}>{k.value}</p>
              </div>
            ))}
          </div>

          {cats.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center">
              <Building2 className="mx-auto h-8 w-8 text-muted-foreground" />
              <p className="mt-3 font-medium text-foreground">Nessun CAT ancora</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Crea il primo centro assistenza o aspetta le richieste da /register-cat.
              </p>
              <Button className="mt-4 gap-2" onClick={() => setShowCreate(true)}>
                <Plus className="h-4 w-4" />
                Nuovo CAT
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {cats.map((cat) => (
                <article key={cat.org_id} className="flex flex-col rounded-xl border border-border bg-card">
                  <div className="flex items-start justify-between gap-3 border-b border-border p-5">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate font-heading text-base font-bold text-foreground">
                          {cat.ragione_sociale || cat.org_id}
                        </h3>
                        <p className="text-xs text-muted-foreground">P.IVA {cat.partita_iva || '—'}</p>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${statoBadgeClass(cat.stato)}`}>
                      {cat.stato_label}
                    </span>
                  </div>

                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-5 text-sm">
                    <div>
                      <dt className="text-xs text-muted-foreground">Dipendenti</dt>
                      <dd className="font-semibold text-foreground">
                        {cat.dipendenti ?? 0}
                        <span className="ml-1 text-xs font-normal text-muted-foreground">({cat.operatori_attivi} tecnici attivi)</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Referente (admin CAT)</dt>
                      <dd className="truncate font-semibold text-foreground">
                        {cat.admin_cat ? `${cat.admin_cat.nome} ${cat.admin_cat.cognome}` : <span className="font-normal text-muted-foreground">Nessuno</span>}
                      </dd>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <dt className="text-xs text-muted-foreground">Contatti</dt>
                      <dd className="truncate text-foreground">
                        {cat.admin_cat?.telefono || cat.admin_cat?.email || cat.pec || '—'}
                      </dd>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <dt className="text-xs text-muted-foreground">Sede</dt>
                      <dd className="truncate text-foreground">{cat.indirizzo || '—'}</dd>
                    </div>
                  </dl>

                  <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border p-4">
                    <Button size="sm" className="gap-1.5" onClick={() => setPanelCat(cat)}>
                      <Users className="h-3.5 w-3.5" />
                      Dipendenti e moduli
                    </Button>
                    <Button size="sm" variant="outline" disabled={updatingOrgId === cat.org_id} onClick={() => openEditModal(cat)}>
                      Modifica dati
                    </Button>
                    {cat.invite_url && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="gap-1.5"
                        onClick={() => {
                          void navigator.clipboard.writeText(cat.invite_url!).then(
                            () => toast.success('Link invito tecnici copiato'),
                            () => toast.error('Impossibile copiare il link')
                          );
                        }}
                      >
                        <LinkIcon className="h-3.5 w-3.5" />
                        Link invito
                      </Button>
                    )}
                    <span className="flex-1" />
                    {cat.stato === 'in_attesa' && (
                      <Button size="sm" disabled={updatingOrgId === cat.org_id} onClick={() => updateStato(cat.org_id, 'attivo')}>
                        Approva
                      </Button>
                    )}
                    {cat.stato === 'attivo' && (
                      <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={updatingOrgId === cat.org_id} onClick={() => updateStato(cat.org_id, 'sospeso')}>
                        Sospendi
                      </Button>
                    )}
                    {cat.stato === 'sospeso' && (
                      <Button size="sm" variant="outline" disabled={updatingOrgId === cat.org_id} onClick={() => updateStato(cat.org_id, 'attivo')}>
                        Riattiva
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {panelCat && (
        <CatDipendentiPanel
          orgId={panelCat.org_id}
          catName={panelCat.ragione_sociale || panelCat.org_id}
          onClose={() => setPanelCat(null)}
          onChanged={() => void loadData()}
        />
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card shadow-2xl">
            <form onSubmit={createCat} className="space-y-4 p-6">
              <div>
                <h2 className="font-heading text-xl font-bold text-foreground">Nuovo CAT</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Il centro sarà attivo subito. I dati fiscali puoi completarli dopo.
                </p>
              </div>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Ragione sociale *</span>
                <input required value={createForm.ragione_sociale} onChange={(e) => setCreateForm({ ...createForm, ragione_sociale: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Partita IVA *</span>
                <input required inputMode="numeric" pattern="\d{11}" maxLength={11} value={createForm.partita_iva} onChange={(e) => setCreateForm({ ...createForm, partita_iva: e.target.value.replace(/\D/g, '') })} className={inputClass} />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">Indirizzo sede</span>
                <input value={createForm.indirizzo} onChange={(e) => setCreateForm({ ...createForm, indirizzo: e.target.value })} className={inputClass} />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block font-medium">PEC</span>
                <input type="email" value={createForm.pec} onChange={(e) => setCreateForm({ ...createForm, pec: e.target.value })} className={inputClass} />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)} disabled={creating}>
                  Annulla
                </Button>
                <Button type="submit" disabled={creating}>
                  {creating ? 'Creazione…' : 'Crea CAT'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card shadow-2xl">
            <div className="p-6">
              <h2 className="mb-1 font-heading text-xl font-bold text-foreground">Modifica CAT</h2>
              <p className="mb-4 text-sm text-muted-foreground">
                {editingCat.ragione_sociale || editingCat.org_id}
              </p>
              <form onSubmit={saveCatDetails} className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-foreground">
                    Partita IVA
                  </label>
                  <input
                    type="text"
                    value={editingCat.partita_iva || ''}
                    readOnly
                    className="w-full cursor-not-allowed rounded-lg border border-input bg-muted px-3 py-2 text-sm text-muted-foreground"
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    La Partita IVA non è modificabile perché identifica il CAT nel sistema.
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-foreground">
                    Ragione sociale *
                  </label>
                  <input
                    type="text"
                    value={editForm.ragione_sociale}
                    onChange={(e) => setEditForm({ ...editForm, ragione_sociale: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-foreground">
                    Indirizzo *
                  </label>
                  <input
                    type="text"
                    value={editForm.indirizzo}
                    onChange={(e) => setEditForm({ ...editForm, indirizzo: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-foreground">
                    Codice fiscale *
                  </label>
                  <input
                    type="text"
                    value={editForm.codice_fiscale}
                    onChange={(e) => setEditForm({ ...editForm, codice_fiscale: e.target.value })}
                    className={inputClass}
                    required
                    maxLength={16}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-foreground">
                    PEC *
                  </label>
                  <input
                    type="email"
                    value={editForm.pec}
                    onChange={(e) => setEditForm({ ...editForm, pec: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-foreground">
                    Codice destinatario SDI *
                  </label>
                  <input
                    type="text"
                    value={editForm.codice_destinatario_sdi}
                    onChange={(e) =>
                      setEditForm({ ...editForm, codice_destinatario_sdi: e.target.value.toUpperCase() })
                    }
                    className={inputClass}
                    required
                    maxLength={7}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={closeEditModal} disabled={savingEdit}>
                    Annulla
                  </Button>
                  <Button type="submit" disabled={savingEdit}>
                    {savingEdit ? 'Salvataggio...' : 'Salva modifiche'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </SidebarLayout>
  );
}
