import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { fixedContext } from '../core/context';
import { MUG, NOTEBOOK, shopStateWith } from '../core/fixtures';
import { createMemoryStore } from '../core/store';
import { createApp } from './app';

interface ApiResult {
  status: number;
  body: any;
}

async function withApi(run: (call: (path: string, init?: RequestInit) => Promise<ApiResult>) => Promise<void>) {
  const ctx = fixedContext();
  const store = createMemoryStore(
    shopStateWith(
      [
        { ...NOTEBOOK, onHand: 12 },
        { ...MUG, onHand: 3 },
      ],
      ctx,
    ),
  );
  const server = createServer(createApp(store, ctx));
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const { port } = server.address() as AddressInfo;

  const call = async (path: string, init?: RequestInit): Promise<ApiResult> => {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
    });
    return { status: response.status, body: await response.json() };
  };

  try {
    await run(call);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
}

describe('Stockroom API', () => {
  it('serves a snapshot with metrics and a balanced ledger', async () => {
    await withApi(async (call) => {
      const { status, body } = await call('/api/state');

      expect(status).toBe(200);
      expect(body.products).toHaveLength(2);
      expect(body.metrics.stockValueMinor).toBe(12 * NOTEBOOK.priceMinor + 3 * MUG.priceMinor);
      expect(body.ledger.ok).toBe(true);
    });
  });

  it('creates an order', async () => {
    await withApi(async (call) => {
      const { status, body } = await call('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ customer: 'Nour H.', lines: [{ sku: NOTEBOOK.sku, quantity: 2 }] }),
      });

      expect(status).toBe(201);
      expect(body.order.reference).toBe('SO-1001');
      expect(body.order.status).toBe('pending');
      expect(body.snapshot.orders).toHaveLength(1);
    });
  });

  it('allocates and fulfils an order, reducing stock', async () => {
    await withApi(async (call) => {
      const created = await call('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ customer: 'Nour H.', lines: [{ sku: NOTEBOOK.sku, quantity: 2 }] }),
      });
      const id = created.body.order.id;

      const allocated = await call(`/api/orders/${id}/allocate`, { method: 'POST' });
      expect(allocated.status).toBe(200);
      expect(allocated.body.order.status).toBe('allocated');
      expect(allocated.body.snapshot.metrics.unitsToPick).toBe(2);

      const fulfilled = await call(`/api/orders/${id}/fulfil`, { method: 'POST' });
      expect(fulfilled.status).toBe(200);
      expect(fulfilled.body.order.status).toBe('fulfilled');
      const product = fulfilled.body.snapshot.products.find((item: any) => item.sku === NOTEBOOK.sku);
      expect(product.onHand).toBe(10);
      expect(product.reserved).toBe(0);
      expect(fulfilled.body.snapshot.ledger.ok).toBe(true);
    });
  });

  it('reports a shortfall instead of overselling, and refuses to ship it', async () => {
    await withApi(async (call) => {
      const created = await call('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ customer: 'Youssef A.', lines: [{ sku: MUG.sku, quantity: 5 }] }),
      });
      const id = created.body.order.id;

      const allocated = await call(`/api/orders/${id}/allocate`, { method: 'POST' });
      expect(allocated.status).toBe(200);
      expect(allocated.body.order.status).toBe('partially_allocated');
      expect(allocated.body.shortfalls).toEqual([{ sku: MUG.sku, requested: 5, allocated: 3, missing: 2 }]);

      const fulfilled = await call(`/api/orders/${id}/fulfil`, { method: 'POST' });
      expect(fulfilled.status).toBe(400);
      expect(fulfilled.body.error.code).toBe('order_status');
    });
  });

  it('rejects a malformed order with a readable message', async () => {
    await withApi(async (call) => {
      const { status, body } = await call('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ customer: '', lines: [] }),
      });

      expect(status).toBe(400);
      expect(body.error.code).toBe('invalid_input');
      expect(typeof body.error.message).toBe('string');
    });
  });

  it('returns 404 for an unknown order', async () => {
    await withApi(async (call) => {
      const { status, body } = await call('/api/orders/ord_nope/allocate', { method: 'POST' });

      expect(status).toBe(404);
      expect(body.error.code).toBe('order_not_found');
    });
  });

  it('restocks a product', async () => {
    await withApi(async (call) => {
      const { status, body } = await call(`/api/products/${MUG.sku}/restock`, {
        method: 'POST',
        body: JSON.stringify({ quantity: 10 }),
      });

      expect(status).toBe(200);
      expect(body.product.onHand).toBe(13);
      expect(body.snapshot.ledger.ok).toBe(true);
    });
  });

  it('serialises two allocations of the same order', async () => {
    await withApi(async (call) => {
      const created = await call('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ customer: 'Mariam S.', lines: [{ sku: MUG.sku, quantity: 2 }] }),
      });
      const id = created.body.order.id;

      const results = await Promise.all([
        call(`/api/orders/${id}/allocate`, { method: 'POST' }),
        call(`/api/orders/${id}/allocate`, { method: 'POST' }),
      ]);

      const statuses = results.map((result) => result.status).sort();
      expect(statuses).toEqual([200, 400]);
      const state = await call('/api/state');
      const mug = state.body.products.find((item: any) => item.sku === MUG.sku);
      expect(mug.reserved).toBe(2);
    });
  });

  it('answers unknown endpoints with a JSON 404', async () => {
    await withApi(async (call) => {
      const { status, body } = await call('/api/nope');

      expect(status).toBe(404);
      expect(body.error.code).toBe('not_found');
    });
  });
});
