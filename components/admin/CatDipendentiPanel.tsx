'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { Search, UserPlus, UserRoundPlus, X } from 'lucide-react';
import { fetchWithAuth, parseResponseBody } from '@/lib/api-helpers';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface CatUtente {
  id: string;
  username: string;
  nome: string;
  cognome: string;
  email: string | null;
  telefono: string | null;
  qualifica: string | null;
  ruolo: string;
  attivo: boolean;
  ultimoAccesso: string | null;
  orgId: string;
  organizzazione: string | null;
  rapportini: number;
}

interface DipendentiData {
  cat: { orgId: string; nome: string | null };
  dipendenti: CatUtente[];
  assegnabili: CatUtente[];
}

type Tab = 'dipendenti' | 'moduli' | 'assegna' | 'nuovo';

interface CatModulo {
  code: string;
  nome: string;
  descrizione: string;
  attivo: boolean;
}

const RUOLO_LABEL: Record<string, string> = {
  admin_cat: 'Admin CAT',
  operatore: 'Tecnico',
};

const inputClass =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30';

const EMPTY_FORM = {
  nome: '',
  cognome: '',
  username: '',
  password: '',
  email: '',
  telefono: '',
  qualifica: '',
  ruolo: 'operatore' as 'operatore' | 'admin_cat',
};

async function fetchDipendenti(orgId: string): Promise<DipendentiData> {
  const res = await fetchWithAuth(`/api/admin/cats/${encodeURIComponent(orgId)}/dipendenti`);
  const body = await parseResponseBody<{ data?: DipendentiData; error?: string }>(res);
  if (!res.ok || !body?.data) throw new Error(body?.error || 'Errore nel caricamento');
  return body.data;
}

function initials(u: CatUtente) {
  return `${u.nome?.charAt(0) ?? ''}${u.cognome?.charAt(0) ?? ''}`.toUpperCase() || '?';
}

/**
 * Gestione del rapporto CAT ↔ dipendenti: elenco, ruolo, attivazione,
 * assegnazione di utenti esistenti e creazione di nuovi dipendenti.
 */
export default function CatDipendentiPanel({
  orgId,
  catName,
  onClose,
  onChanged,
}: {
  orgId: string;
  catName: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [data, setData] = useState<DipendentiData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('dipendenti');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [assignRole, setAssignRole] = useState<'operatore' | 'admin_cat'>('operatore');
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [moduli, setModuli] = useState<CatModulo[] | null>(null);
  const [savingModulo, setSavingModulo] = useState<string | null>(null);

  const loadModuli = useCallback(
    () =>
      fetchWithAuth(`/api/admin/cats/${encodeURIComponent(orgId)}/moduli`)
        .then((res) => parseResponseBody<{ data?: CatModulo[]; error?: string }>(res))
        .then((body) => setModuli(body?.data ?? []))
        .catch(() => toast.error('Errore nel caricamento dei moduli')),
    [orgId]
  );

  const toggleModulo = async (m: CatModulo) => {
    setSavingModulo(m.code);
    try {
      const res = await fetchWithAuth(`/api/admin/cats/${encodeURIComponent(orgId)}/moduli`, {
        method: 'PUT',
        body: JSON.stringify({ module_code: m.code, attivo: !m.attivo }),
      });
      const out = await parseResponseBody<{ error?: string }>(res);
      if (!res.ok) throw new Error(out?.error || 'Salvataggio non riuscito');
      setModuli((prev) => prev?.map((x) => (x.code === m.code ? { ...x, attivo: !m.attivo } : x)) ?? null);
      toast.success(`${m.nome} ${m.attivo ? 'disattivato' : 'attivato'} per tutto il CAT`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Salvataggio non riuscito');
    } finally {
      setSavingModulo(null);
    }
  };

  const load = useCallback(
    () =>
      fetchDipendenti(orgId)
        .then((d) => {
          setData(d);
          setError(null);
        })
        .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Errore')),
    [orgId]
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const patch = async (body: Record<string, unknown>, successMsg: string) => {
    setBusyId(String(body.utente_id));
    try {
      const res = await fetchWithAuth(`/api/admin/cats/${encodeURIComponent(orgId)}/dipendenti`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      const out = await parseResponseBody<{ error?: string }>(res);
      if (!res.ok) throw new Error(out?.error || 'Operazione non riuscita');
      toast.success(successMsg);
      await load();
      onChanged();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Operazione non riuscita');
    } finally {
      setBusyId(null);
    }
  };

  const createDipendente = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetchWithAuth(`/api/admin/cats/${encodeURIComponent(orgId)}/dipendenti`, {
        method: 'POST',
        body: JSON.stringify(form),
      });
      const out = await parseResponseBody<{ error?: string }>(res);
      if (!res.ok) throw new Error(out?.error || 'Creazione non riuscita');
      toast.success(`${form.nome} ${form.cognome} aggiunto al CAT`);
      setForm(EMPTY_FORM);
      setTab('dipendenti');
      await load();
      onChanged();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Creazione non riuscita');
    } finally {
      setSaving(false);
    }
  };

  const assegnabili = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data?.assegnabili ?? [];
    if (!q) return list;
    return list.filter((u) =>
      [u.nome, u.cognome, u.username, u.email, u.organizzazione].some((v) => v?.toLowerCase().includes(q))
    );
  }, [data, search]);

  const tabs: Array<{ key: Tab; label: string; short: string }> = [
    { key: 'dipendenti', label: `Dipendenti${data ? ` (${data.dipendenti.length})` : ''}`, short: `Dipendenti${data ? ` (${data.dipendenti.length})` : ''}` },
    { key: 'moduli', label: 'Moduli', short: 'Moduli' },
    { key: 'assegna', label: 'Assegna esistente', short: 'Assegna' },
    { key: 'nuovo', label: 'Nuovo dipendente', short: 'Nuovo' },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <aside className="flex h-full w-full max-w-xl flex-col bg-card shadow-2xl animate-fadeIn" role="dialog" aria-label={`Dipendenti di ${catName}`}>
        <header className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Dipendenti CAT</p>
            <h2 className="mt-0.5 font-heading text-lg font-bold text-foreground">{catName}</h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Chiudi">
            <X className="h-4 w-4" />
          </Button>
        </header>

        <nav className="flex gap-1 border-b border-border px-5 pt-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                if (t.key === 'moduli' && moduli === null) void loadModuli();
              }}
              className={cn(
                '-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
                tab === t.key
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <span className="sm:hidden">{t.short}</span>
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </nav>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && <p className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          {!data && !error && <p className="py-10 text-center text-sm text-muted-foreground">Caricamento…</p>}

          {data && tab === 'dipendenti' && (
            data.dipendenti.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-muted-foreground">Questo CAT non ha ancora dipendenti.</p>
                <div className="mt-4 flex justify-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setTab('assegna')}>Assegna esistente</Button>
                  <Button size="sm" onClick={() => setTab('nuovo')}>Nuovo dipendente</Button>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {data.dipendenti.map((u) => (
                  <li key={u.id} className={cn('py-3', !u.attivo && 'opacity-60')}>
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-xs font-bold text-white">
                        {initials(u)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {u.nome} {u.cognome}
                          {!u.attivo && <span className="ml-2 text-xs font-medium text-muted-foreground">(disattivato)</span>}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          @{u.username}
                          {u.email ? ` · ${u.email}` : ''}
                          {` · ${u.rapportini} rapportini`}
                        </p>
                      </div>
                      <select
                        value={u.ruolo === 'admin_cat' ? 'admin_cat' : 'operatore'}
                        disabled={busyId === u.id}
                        onChange={(e) =>
                          void patch(
                            { azione: 'ruolo', utente_id: u.id, ruolo: e.target.value },
                            'Ruolo aggiornato'
                          )
                        }
                        className="min-h-9 rounded-md border border-input bg-background px-2 py-1 text-xs"
                        aria-label="Ruolo"
                      >
                        <option value="operatore">Tecnico</option>
                        <option value="admin_cat">Admin CAT</option>
                      </select>
                    </div>
                    <div className="mt-2 flex gap-2 pl-12">
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() =>
                          void patch(
                            { azione: 'attivo', utente_id: u.id, attivo: !u.attivo },
                            u.attivo ? 'Utente disattivato' : 'Utente riattivato'
                          )
                        }
                        className="py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        {u.attivo ? 'Disattiva' : 'Riattiva'}
                      </button>
                      <span className="self-center text-xs text-border">|</span>
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Togliere ${u.nome} ${u.cognome} dal CAT? Torna nella tua organizzazione come tecnico. I rapportini già fatti restano al CAT.`
                            )
                          ) {
                            void patch({ azione: 'rimuovi', utente_id: u.id }, 'Utente tolto dal CAT');
                          }
                        }}
                        className="py-1.5 text-xs font-medium text-destructive hover:underline"
                      >
                        Togli dal CAT
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )
          )}

          {tab === 'moduli' && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                I moduli attivi valgono per tutti i dipendenti del CAT. Se un modulo è spento, nessun
                dipendente del CAT può usarlo.
              </p>
              {moduli === null ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Caricamento…</p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {moduli.map((m) => (
                    <li key={m.code} className="flex items-center gap-3 px-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">{m.nome}</p>
                        <p className="text-xs text-muted-foreground">{m.descrizione}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={m.attivo}
                        aria-label={`${m.nome}: ${m.attivo ? 'attivo' : 'spento'}`}
                        disabled={savingModulo === m.code}
                        onClick={() => void toggleModulo(m)}
                        className={cn(
                          'relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50',
                          m.attivo ? 'bg-primary' : 'bg-zinc-300 dark:bg-zinc-700'
                        )}
                      >
                        <span
                          className={cn(
                            'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
                            m.attivo ? 'translate-x-[22px]' : 'translate-x-0.5'
                          )}
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {data && tab === 'assegna' && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Sposta nel CAT un utente che esiste già. I rapportini che ha già compilato restano
                all&apos;organizzazione di prima.
              </p>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cerca per nome, username, organizzazione…"
                    className={cn(inputClass, 'pl-9')}
                  />
                </div>
                <select
                  value={assignRole}
                  onChange={(e) => setAssignRole(e.target.value as 'operatore' | 'admin_cat')}
                  className="rounded-lg border border-input bg-background px-2 text-sm"
                  aria-label="Ruolo nel CAT"
                >
                  <option value="operatore">come Tecnico</option>
                  <option value="admin_cat">come Admin CAT</option>
                </select>
              </div>
              {assegnabili.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Nessun utente da assegnare.</p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border border-border">
                  {assegnabili.map((u) => (
                    <li key={u.id} className="flex items-center gap-3 px-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {u.nome} {u.cognome}{' '}
                          <span className="text-xs font-normal text-muted-foreground">@{u.username}</span>
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {u.organizzazione} · {RUOLO_LABEL[u.ruolo] ?? u.ruolo} · {u.rapportini} rapportini
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === u.id}
                        className="gap-1.5"
                        onClick={() =>
                          void patch(
                            { azione: 'assegna', utente_id: u.id, ruolo: assignRole },
                            `${u.nome} ${u.cognome} assegnato al CAT`
                          )
                        }
                      >
                        <UserRoundPlus className="h-3.5 w-3.5" />
                        Assegna
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {data && tab === 'nuovo' && (
            <form onSubmit={createDipendente} className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Crea l&apos;accesso per un dipendente del CAT. Al primo accesso dovrà cambiare la password.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">
                  <span className="mb-1 block font-medium">Nome *</span>
                  <input required value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} className={inputClass} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block font-medium">Cognome *</span>
                  <input required value={form.cognome} onChange={(e) => setForm({ ...form, cognome: e.target.value })} className={inputClass} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block font-medium">Username *</span>
                  <input required minLength={3} autoComplete="off" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className={inputClass} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block font-medium">Password iniziale *</span>
                  <input required minLength={8} type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={inputClass} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block font-medium">Email</span>
                  <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block font-medium">Telefono</span>
                  <input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} className={inputClass} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block font-medium">Qualifica</span>
                  <input value={form.qualifica} placeholder="Es. Tecnico manutentore" onChange={(e) => setForm({ ...form, qualifica: e.target.value })} className={inputClass} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block font-medium">Ruolo</span>
                  <select value={form.ruolo} onChange={(e) => setForm({ ...form, ruolo: e.target.value as 'operatore' | 'admin_cat' })} className={inputClass}>
                    <option value="operatore">Tecnico</option>
                    <option value="admin_cat">Admin CAT</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={saving} className="gap-2">
                  <UserPlus className="h-4 w-4" />
                  {saving ? 'Creazione…' : 'Crea dipendente'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
}
