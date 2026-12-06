'use client';

/** Altezza footer fisso mobile: 2 pulsanti impilati + padding + safe area */
const MOBILE_FOOTER_OFFSET = 'calc(11rem + env(safe-area-inset-bottom, 0px))';

interface Props {
  step: number;
  totalSteps: number;
  onBack: () => void;
  onNext: () => void;
  onSave: () => void;
}

/** Navigazione tra gli step (fissa in basso su mobile). */
export default function RapportinoFormFooter({ step, totalSteps, onBack, onNext, onSave }: Props) {
  return (
    <>
      <div
        className="sm:hidden"
        style={{ height: MOBILE_FOOTER_OFFSET }}
        aria-hidden
      />

      <div className="fixed bottom-0 left-0 right-0 z-[45] border-t border-border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:static sm:z-auto sm:mt-10 sm:border-t sm:bg-transparent sm:p-0">
        <div className="mx-auto flex max-w-4xl flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <button
            type="button"
            onClick={onBack}
            disabled={step === 1}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-border px-8 py-4 font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Indietro
          </button>
          {step < totalSteps ? (
            <button
              type="button"
              onClick={onNext}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-8 py-4 font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto"
            >
              Avanti
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSave}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-emerald-600 px-8 py-4 font-medium text-white transition-colors hover:bg-emerald-700 sm:w-auto"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Salva Rapportino
            </button>
          )}
        </div>
      </div>
    </>
  );
}
