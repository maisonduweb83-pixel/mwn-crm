// Polyfill localStorage for Vitest (node environment).
const store = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
  setItem: (key: string, value: string) => { store.set(key, String(value)); },
  removeItem: (key: string) => { store.delete(key); },
  clear: () => { store.clear(); },
  key: (i: number) => Array.from(store.keys())[i] ?? null,
  get length() { return store.size; },
};
// @ts-expect-error polyfill
globalThis.localStorage = localStorageMock;
// Also sessionStorage
// @ts-expect-error polyfill
globalThis.sessionStorage = { ...localStorageMock };
