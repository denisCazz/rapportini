import '@testing-library/jest-dom';
import { vi, beforeEach } from 'vitest';

// localStorage in memoria (funzionante): i test di bozze/undo leggono quello che scrivono
function createMemoryStorage(): Storage {
  let store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store = new Map();
    },
  };
}
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'localStorage', { value: createMemoryStorage(), configurable: true });
}

// Mock fetch
global.fetch = vi.fn();

// Reset mocks before each test
beforeEach(() => {
  vi.clearAllMocks();
  if (typeof window !== 'undefined') window.localStorage.clear();
});
