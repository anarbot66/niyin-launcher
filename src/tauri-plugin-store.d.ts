declare module "@tauri-apps/plugin-store" {
    export interface StoreOptions {
      autoSave?: boolean | number;
    }
  
    export interface Store {
      get<T>(key: string): Promise<T | undefined>;
  
      set(
        key: string,
        value: unknown,
      ): Promise<void>;
    }
  
    export function load(
      path: string,
      options?: StoreOptions,
    ): Promise<Store>;
  }