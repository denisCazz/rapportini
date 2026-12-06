import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * `false` durante il render sul server e l'hydration, `true` dopo sul client.
 *
 * Serve ai componenti che leggono localStorage (auth, impostazioni, consensi):
 * finché è `false` rendono lo stesso markup del server, così non c'è mismatch,
 * e senza il classico `useEffect(() => setMounted(true), [])`.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
