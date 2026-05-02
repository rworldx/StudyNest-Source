export interface IndexedDbStoreConfig {
  dbName: string;
  storeName: string;
  version?: number;
}

export class SimpleIndexedDbStore<T = unknown> {
  private db: IDBDatabase | null = null;
  private readonly dbName: string;
  private readonly storeName: string;
  private readonly version: number;

  constructor(config: IndexedDbStoreConfig) {
    this.dbName = config.dbName;
    this.storeName = config.storeName;
    this.version = config.version || 1;
  }

  async open(): Promise<void> {
    if (this.db) return;
    this.db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          db.createObjectStore(this.storeName);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  private async withStore(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => void): Promise<unknown> {
    await this.open();
    const db = this.db as IDBDatabase;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, mode);
      const store = tx.objectStore(this.storeName);
      fn(store);
      tx.oncomplete = () => resolve(undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async get(key: IDBValidKey): Promise<T | undefined> {
    await this.open();
    const db = this.db as IDBDatabase;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(this.storeName, 'readonly');
      const store = tx.objectStore(this.storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  }

  async set(key: IDBValidKey, value: T): Promise<void> {
    await this.withStore('readwrite', (store) => { store.put(value, key); });
  }

  async delete(key: IDBValidKey): Promise<void> {
    await this.withStore('readwrite', (store) => { store.delete(key); });
  }

  async clear(): Promise<void> {
    await this.withStore('readwrite', (store) => { store.clear(); });
  }
}


