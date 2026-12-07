'use client';

import { useEffect, useState } from 'react';
import { useStoredSettings } from '@/lib/use-stored-settings';
import { useHydrated } from '@/lib/use-hydrated';
import BrandLogo from '@/components/BrandLogo';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AziendaSettings } from '@/types';
import { auth } from '@/lib/auth';
import { storage } from '@/lib/storage';
import { isTestEnv } from '@/lib/env';
import { Sheet, SheetClose, SheetContent } from '@/components/ui/sheet';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Menu,
  Moon,
  Sun,
  X,
  Home,
  FileText,
  BarChart3,
  Users,
  Settings,
  LogOut,
  Plus,
  Calendar,
  ClipboardList,
  Bell,
  Puzzle,
  Contact,
  Package,
  Mail,
  CreditCard,
  MapPin,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PAID_MODULES } from '@/lib/modules';
import InstallPWAButton from '@/components/InstallPWA';

const MODULE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  pianificazione_interventi: Calendar,
  assegnazione_lavori: ClipboardList,
  notifiche_scadenze: Bell,
  magazzino_ricambi: Package,
  report_cliente: Mail,
  preventivi: FileText,
  planner: MapPin,
};

interface SidebarLayoutProps {
  settings: AziendaSettings;
  pageTitle: string;
  pageSubtitle?: string;
  children: React.ReactNode;
  onLogout?: () => void;
  onNewRapportino?: () => void;
  onExportPDF?: () => void;
  topActions?: React.ReactNode;
}

const navLinkClass = (active: boolean) =>
  cn(
    'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
    active
      ? 'bg-white/[0.08] text-white'
      : 'text-zinc-400 hover:bg-white/[0.05] hover:text-white'
  );

const navIconClass = (active: boolean) =>
  cn(
    'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors duration-200',
    active
      ? 'bg-primary text-white shadow-sm'
      : 'bg-white/[0.06] text-zinc-400 group-hover:text-white'
  );

const sectionLabelClass =
  'mb-1 mt-5 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500 first:mt-0';

export default function SidebarLayout({
  settings,
  pageTitle,
  children,
  onLogout,
  onExportPDF,
  topActions,
}: SidebarLayoutProps) {
  const pathname = usePathname();
  // Sessione e ruoli si leggono da localStorage solo dopo l'hydration (sul server non esistono)
  const hydrated = useHydrated();
  const user = hydrated ? auth.getUser() : null;
  const isAdmin = hydrated && auth.isAdmin();
  const isPlatformAdmin = hydrated && auth.isPlatformAdmin();
  const isCatAdmin = hydrated && auth.isCatAdmin();
  const canManageModules = hydrated && auth.canManageModulesAdmin();
  const canCreateRapportini = hydrated && auth.canCreateRapportini();
  // Il menu mobile è aperto solo sulla pagina dove l'utente l'ha aperto
  const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
  const mobileOpen = mobileOpenPath !== null && mobileOpenPath === pathname;
  const setMobileOpen = (open: boolean) => setMobileOpenPath(open ? pathname : null);
  // Tema letto da localStorage (si aggiorna da solo quando cambia)
  const darkMode = Boolean(useStoredSettings().darkMode);

  const isActive = (path: string) => pathname === path;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [mobileOpen]);

  const toggleDarkMode = () => {
    const newDarkMode = !darkMode;
    const currentSettings = storage.getSettings();
    storage.saveSettings({ ...currentSettings, darkMode: newDarkMode });
  };

  const NavItem = ({
    href,
    icon: Icon,
    label,
    active,
  }: {
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    active: boolean;
  }) => (
    <Link href={href} onClick={() => setMobileOpen(false)} className={navLinkClass(active)}>
      {active && (
        <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-primary" aria-hidden />
      )}
      <span className={navIconClass(active)}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </Link>
  );

  const renderNavContent = ({ showCloseButton = false }: { showCloseButton?: boolean } = {}) => (
    <>
      <div className="border-b border-white/[0.06] px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="flex min-w-0 flex-1 flex-col gap-1.5" onClick={() => setMobileOpen(false)}>
            <span className="flex h-16 items-center justify-center rounded-xl bg-white px-4 shadow-sm">
              <BrandLogo src={settings.logo} alt={settings.nomeAzienda} className="h-12 w-full" />
            </span>
            <span className="px-1 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-500">
              Gestione rapportini
            </span>
          </Link>
          {showCloseButton && (
            <SheetClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0 text-zinc-400 hover:bg-white/10 hover:text-white"
                  aria-label="Chiudi menu"
                />
              }
            >
              <X className="h-4 w-4" />
            </SheetClose>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
        <p className={sectionLabelClass}>Menu</p>
        <NavItem href="/" icon={Home} label="Dashboard" active={isActive('/')} />
        <NavItem
          href="/rapportini"
          icon={FileText}
          label="Rapportini"
          active={isActive('/rapportini') || pathname.startsWith('/rapportini/')}
        />

        {user?.ruolo === 'operatore' && (
          <>
            <p className={sectionLabelClass}>Moduli</p>
            {PAID_MODULES.map((modulo) => (
              <NavItem
                key={modulo.code}
                href={modulo.href}
                icon={MODULE_ICONS[modulo.code] ?? FileText}
                label={modulo.nome}
                active={pathname === modulo.href || pathname.startsWith(`${modulo.href}/`)}
              />
            ))}
            <NavItem
              href="/utente/abbonamento"
              icon={CreditCard}
              label="Abbonamento"
              active={isActive('/utente/abbonamento')}
            />
          </>
        )}

        {isAdmin && (
          <>
            <p className={sectionLabelClass}>Amministrazione</p>
            <NavItem href="/admin" icon={BarChart3} label="Statistiche" active={isActive('/admin')} />
            <NavItem href="/admin/clienti" icon={Contact} label="Clienti" active={isActive('/admin/clienti')} />
            <NavItem
              href="/admin/gestione-utenti"
              icon={Users}
              label="Utenti"
              active={isActive('/admin/users') || isActive('/admin/gestione-utenti')}
            />
            {isPlatformAdmin && (
              <NavItem href="/admin/cats" icon={Contact} label="Gestione CAT" active={isActive('/admin/cats')} />
            )}
            <NavItem
              href="/admin/impostazioni"
              icon={Settings}
              label="Impostazioni"
              active={isActive('/admin/impostazioni')}
            />
            {isCatAdmin && (
              <NavItem
                href="/admin/cat-moduli"
                icon={Puzzle}
                label="Moduli operatori"
                active={isActive('/admin/cat-moduli')}
              />
            )}
            {canManageModules && (
              <NavItem href="/admin/moduli" icon={Puzzle} label="Moduli" active={isActive('/admin/moduli')} />
            )}
          </>
        )}
      </nav>

      {(canCreateRapportini || onExportPDF) && (
        <div className="space-y-2 border-t border-white/[0.06] px-3 py-3">
          {canCreateRapportini && (
            <Link
              href="/rapportini/nuovo"
              onClick={() => setMobileOpen(false)}
              className={cn(
                buttonVariants({ variant: 'default' }),
                'w-full justify-center gap-2'
              )}
            >
              <Plus className="h-4 w-4" />
              Nuovo rapportino
            </Link>
          )}
          {onExportPDF && (
            <Button variant="ghost" className="w-full text-zinc-300 hover:bg-white/10 hover:text-white" onClick={() => { setMobileOpen(false); onExportPDF(); }}>
              Esporta PDF
            </Button>
          )}
        </div>
      )}

      <div className="space-y-2 border-t border-white/[0.06] p-3">
        <InstallPWAButton />

        <Button variant="ghost" className="w-full justify-center gap-2 text-zinc-300 hover:bg-white/10 hover:text-white" onClick={toggleDarkMode}>
          {darkMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          {darkMode ? 'Tema scuro' : 'Tema chiaro'}
        </Button>

        <Link
          href="/utente"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-2 transition-colors hover:bg-white/[0.08]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary font-heading text-xs font-bold text-white">
            {user?.nome?.charAt(0)}{user?.cognome?.charAt(0)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">
              {user?.nome} {user?.cognome}
            </p>
            <p className="text-xs capitalize text-zinc-500">{user?.ruolo}</p>
          </div>
        </Link>

        {onLogout && (
          <Button variant="ghost" className="w-full justify-center gap-2 text-zinc-400 hover:bg-white/10 hover:text-white" onClick={onLogout}>
            <LogOut className="h-4 w-4" />
            Esci
          </Button>
        )}
      </div>
    </>
  );

  return (
    <div className="app-shell">
      <aside className="fixed left-0 top-0 z-20 hidden h-screen w-64 flex-col bg-zinc-950 text-zinc-100 lg:flex">
        {renderNavContent()}
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-[min(88vw,320px)] gap-0 border-0 !bg-zinc-950 p-0 text-zinc-100 lg:hidden"
        >
          <div className="flex h-full max-h-[100dvh] flex-col overflow-y-auto">
            {renderNavContent({ showCloseButton: true })}
          </div>
        </SheetContent>
      </Sheet>

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-6 lg:pl-72">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setMobileOpen(true)}
              className="shrink-0 lg:hidden"
              aria-label="Apri menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <h1 className="truncate font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {pageTitle}
              </h1>
              {isTestEnv() && (
                <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  TEST
                </span>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:pl-72">
          {topActions && (
            <div className="mb-4 flex w-full flex-wrap items-center justify-start gap-2 sm:justify-end">
              {topActions}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
