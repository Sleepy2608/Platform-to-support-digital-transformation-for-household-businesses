export type OfflineOrderStatus = 'PENDING' | 'SYNCED' | 'CONFLICT';

export interface OfflineOrderItem {
  productId: number;
  unitId?: number;
  quantity: number;
  unitPrice?: number;
}

export interface OfflineOrderRecord {
  clientOrderId: string;
  businessId: number;
  customerId?: number | null;
  note?: string;
  items: OfflineOrderItem[];
  createdAt: string;
  status: OfflineOrderStatus;
  attempts: number;
  lastError?: string;
}

export interface CatalogSnapshot<T = unknown> {
  businessId: number;
  savedAt: string;
  products: T[];
}

export interface OfflinePosStore {
  getOrder(clientOrderId: string): Promise<OfflineOrderRecord | undefined>;
  putOrder(order: OfflineOrderRecord): Promise<void>;
  listOrders(): Promise<OfflineOrderRecord[]>;
  saveSnapshot<T>(snapshot: CatalogSnapshot<T>): Promise<void>;
  loadSnapshot<T>(businessId: number): Promise<CatalogSnapshot<T> | undefined>;
}

export interface SyncOrderResult {
  outcome: 'SYNCED' | 'CONFLICT' | 'RETRY';
  reason?: string;
}

export interface SyncSummary {
  synced: number;
  conflicts: number;
  failed: number;
}

const DB_NAME = 'hbdt_offline_pos';
const DB_VERSION = 1;
const STORE_ORDERS = 'pending_orders';
const STORE_CATALOG = 'catalog_snapshots';

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ORDERS)) {
        db.createObjectStore(STORE_ORDERS, { keyPath: 'clientOrderId' });
      }
      if (!db.objectStoreNames.contains(STORE_CATALOG)) {
        db.createObjectStore(STORE_CATALOG, { keyPath: 'businessId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openOfflineDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = fn(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error(`IndexedDB error in ${storeName}`));
        tx.oncomplete = () => db.close();
        tx.onerror = () => db.close();
      }),
  );
}

export const indexedDbPosStore: OfflinePosStore = {
  getOrder: (id) => runTx<OfflineOrderRecord | undefined>(STORE_ORDERS, 'readonly', (s) => s.get(id)),
  putOrder: (order) => runTx<IDBValidKey>(STORE_ORDERS, 'readwrite', (s) => s.put(order)).then(() => undefined),
  listOrders: () => runTx<OfflineOrderRecord[]>(STORE_ORDERS, 'readonly', (s) => s.getAll()),
  saveSnapshot: (snapshot) =>
    runTx<IDBValidKey>(STORE_CATALOG, 'readwrite', (s) => s.put(snapshot)).then(() => undefined),
  loadSnapshot: <T>(businessId: number) =>
    runTx<CatalogSnapshot<T> | undefined>(STORE_CATALOG, 'readonly', (s) => s.get(businessId)),
};

export function createInMemoryPosStore(): OfflinePosStore {
  const orders = new Map<string, OfflineOrderRecord>();
  const snapshots = new Map<number, CatalogSnapshot>();
  return {
    async getOrder(id) {
      const found = orders.get(id);
      return found ? { ...found, items: [...found.items] } : undefined;
    },
    async putOrder(order) {
      orders.set(order.clientOrderId, { ...order, items: [...order.items] });
    },
    async listOrders() {
      return Array.from(orders.values()).map((o) => ({ ...o, items: [...o.items] }));
    },
    async saveSnapshot(snapshot) {
      snapshots.set(snapshot.businessId, { ...snapshot, products: [...snapshot.products] });
    },
    async loadSnapshot<T>(businessId: number) {
      const found = snapshots.get(businessId);
      return found ? ({ ...found, products: [...found.products] } as CatalogSnapshot<T>) : undefined;
    },
  };
}

export async function enqueueOfflineOrder(
  input: Omit<OfflineOrderRecord, 'createdAt' | 'status' | 'attempts' | 'lastError'>,
  store: OfflinePosStore = indexedDbPosStore,
): Promise<OfflineOrderRecord> {
  const existing = await store.getOrder(input.clientOrderId);
  if (existing) {
    return existing;
  }
  const record: OfflineOrderRecord = {
    ...input,
    items: [...input.items],
    createdAt: new Date().toISOString(),
    status: 'PENDING',
    attempts: 0,
  };
  await store.putOrder(record);
  return record;
}

export async function listPendingOrders(
  store: OfflinePosStore = indexedDbPosStore,
): Promise<OfflineOrderRecord[]> {
  const all = await store.listOrders();
  return all.filter((o) => o.status === 'PENDING' || o.status === 'CONFLICT');
}

export async function saveCatalogSnapshot<T>(
  businessId: number,
  products: T[],
  store: OfflinePosStore = indexedDbPosStore,
): Promise<CatalogSnapshot<T>> {
  const snapshot: CatalogSnapshot<T> = {
    businessId,
    savedAt: new Date().toISOString(),
    products: [...products],
  };
  await store.saveSnapshot(snapshot);
  return snapshot;
}

export async function syncPendingOrders(
  submitOrder: (order: OfflineOrderRecord) => Promise<SyncOrderResult>,
  store: OfflinePosStore = indexedDbPosStore,
): Promise<SyncSummary> {
  const all = await store.listOrders();
  const pending = all
    .filter((o) => o.status === 'PENDING')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  let synced = 0;
  let conflicts = 0;
  let failed = 0;

  for (const order of pending) {
    const attempts = order.attempts + 1;
    try {
      const result = await submitOrder(order);
      if (result.outcome === 'SYNCED') {
        await store.putOrder({ ...order, status: 'SYNCED', attempts, lastError: undefined });
        synced += 1;
      } else if (result.outcome === 'CONFLICT') {
        await store.putOrder({
          ...order,
          status: 'CONFLICT',
          attempts,
          lastError: result.reason || 'Conflict requires manual review',
        });
        conflicts += 1;
      } else {
        await store.putOrder({ ...order, status: 'PENDING', attempts, lastError: result.reason });
        failed += 1;
      }
    } catch (err) {
      await store.putOrder({
        ...order,
        status: 'PENDING',
        attempts,
        lastError: err instanceof Error ? err.message : 'Network error',
      });
      failed += 1;
    }
  }

  return { synced, conflicts, failed };
}
