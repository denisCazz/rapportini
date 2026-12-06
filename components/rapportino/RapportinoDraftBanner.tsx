'use client';

interface Props {
  step: number;
  totalSteps: number;
  onResume: () => void;
  onDiscard: () => void;
}

/** Avviso "bozza salvata": riprendi o scarta. */
export default function RapportinoDraftBanner({ step, totalSteps, onResume, onDiscard }: Props) {
  return (
      <div className="mb-6 flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 p-4 dark:border-amber-800/50 dark:bg-amber-900/20 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
          Hai una bozza salvata allo step {step} di {totalSteps}. Vuoi riprendere da dove avevi lasciato?
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onResume}
            className="rounded-xl bg-primary-500 px-4 py-2 text-sm font-bold text-white hover:bg-primary-600"
          >
            Riprendi
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="rounded-xl border border-amber-300 px-4 py-2 text-sm font-medium text-amber-900 dark:border-amber-700 dark:text-amber-100"
          >
            Scarta
          </button>
        </div>
      </div>
  );
}
