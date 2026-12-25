import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  createInMemoryPosStore,
  enqueueOfflineOrder,
  listPendingOrders,
  saveCatalogSnapshot,
  syncPendingOrders,
} from '../app/lib/offlinePosQueue.ts';

describe('offlinePosQueue', () => {
  it('enqueues orders idempotently by clientOrderId', async () => {
    const store = createInMemoryPosStore();
    const first = await enqueueOfflineOrder(
      { clientOrderId: 'ord-1', businessId: 10, items: [{ productId: 1, quantity: 2 }] },
      store,
    );
    const duplicate = await enqueueOfflineOrder(
      { clientOrderId: 'ord-1', businessId: 10, items: [{ productId: 1, quantity: 99 }] },
      store,
    );

    assert.equal(duplicate.items[0].quantity, first.items[0].quantity);
    assert.equal((await store.listOrders()).length, 1);
  });

  it('saves and reloads catalog snapshots per business', async () => {
    const store = createInMemoryPosStore();
    await saveCatalogSnapshot(7, [{ id: 1, name: 'Xi mang PCB40' }], store);
    const loaded = await store.loadSnapshot<{ id: number; name: string }>(7);

    assert.ok(loaded);
    assert.equal(loaded.products.length, 1);
    assert.equal(loaded.products[0].name, 'Xi mang PCB40');
  });

  it('syncs orders, marks conflicts, and retains transient failures for retry', async () => {
    const store = createInMemoryPosStore();
    await enqueueOfflineOrder(
      { clientOrderId: 'ok-1', businessId: 1, items: [{ productId: 1, quantity: 1 }] },
      store,
    );
    await enqueueOfflineOrder(
      { clientOrderId: 'conflict-1', businessId: 1, items: [{ productId: 2, quantity: 50 }] },
      store,
    );
    await enqueueOfflineOrder(
      { clientOrderId: 'retry-1', businessId: 1, items: [{ productId: 3, quantity: 1 }] },
      store,
    );

    const summary = await syncPendingOrders(async (order) => {
      if (order.clientOrderId === 'ok-1') return { outcome: 'SYNCED' };
      if (order.clientOrderId === 'conflict-1') return { outcome: 'CONFLICT', reason: 'Insufficient stock' };
      throw new Error('Offline');
    }, store);

    assert.deepEqual(summary, { synced: 1, conflicts: 1, failed: 1 });

    const remaining = await listPendingOrders(store);
    assert.equal(remaining.length, 2);
    assert.equal((await store.getOrder('ok-1'))?.status, 'SYNCED');
    assert.equal((await store.getOrder('conflict-1'))?.status, 'CONFLICT');
    assert.equal((await store.getOrder('conflict-1'))?.lastError, 'Insufficient stock');
    assert.equal((await store.getOrder('retry-1'))?.status, 'PENDING');
    assert.equal((await store.getOrder('retry-1'))?.attempts, 1);

    // Second run must not re-submit synced or conflict orders
    const secondCalls: string[] = [];
    await syncPendingOrders(async (order) => {
      secondCalls.push(order.clientOrderId);
      return { outcome: 'SYNCED' };
    }, store);
    assert.deepEqual(secondCalls, ['retry-1']);
  });
});
