// The web preview's storage: the browser's localStorage, with the same synchronous calls as expo-sqlite's kv-store
// (which on the web needs a wasm worker and cross-origin isolation the preview doesn't set up).

export const storage = {
  getItemSync(key: string): string | null {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  setItemSync(key: string, value: string): void {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // Private windows can refuse storage; settings then hold for the session.
    }
  },
  removeItemSync(key: string): void {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // As above.
    }
  },
  // The asynchronous calls, as the kv-store has them: Supabase keeps the sign-in through these.
  async getItem(key: string): Promise<string | null> {
    return storage.getItemSync(key);
  },
  async setItem(key: string, value: string): Promise<void> {
    storage.setItemSync(key, value);
  },
  async removeItem(key: string): Promise<void> {
    storage.removeItemSync(key);
  },
};
