'use client';

import type { UseFormRegister } from 'react-hook-form';
import type { RapportinoFormValues } from '@/lib/validators/rapportino-form';

interface Props {
  register: UseFormRegister<RapportinoFormValues>;
}

/** Step 1: dati dell'operatore che esegue l'intervento. */
export default function RapportinoStepOperatore({ register }: Props) {
  return (
    <div className="space-y-6 pb-2 sm:pb-0">
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-3 sm:items-center sm:gap-4 sm:p-4">
        <div className="shrink-0 rounded-xl bg-primary/10 p-2.5 text-primary ring-1 ring-inset ring-primary/20 sm:p-3">
          <svg className="h-5 w-5 sm:h-6 sm:w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </div>
        <div className="min-w-0">
          <h3 className="text-base sm:text-lg font-bold text-foreground">Dati Operatore</h3>
          <p className="text-sm text-muted-foreground font-medium">Inserisci le informazioni dell&apos;operatore che esegue l&apos;intervento</p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="mb-1.5 block text-sm font-bold text-foreground">
            Nome <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            {...register('operatore.nome')}
            className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
            required
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-bold text-foreground">
            Cognome <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            {...register('operatore.cognome')}
            className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
            required
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-bold text-foreground">
            Telefono <span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            {...register('operatore.telefono')}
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
            {...register('operatore.email')}
            className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground"
          />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1.5 block text-sm font-bold text-foreground">
            Qualifica <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            {...register('operatore.qualifica')}
            className="w-full px-4 py-3 border border-input rounded-md focus:ring-2 focus:ring-ring text-foreground bg-background placeholder:text-muted-foreground scroll-mb-[calc(11rem+env(safe-area-inset-bottom,0px))]"
            placeholder="Es. Tecnico specializzato"
            required
          />
        </div>
      </div>
    </div>
  );
}
