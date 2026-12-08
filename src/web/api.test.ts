import { describe, expect, it } from 'vitest';
import { fixedContext } from '../core/context';
import { MUG, NOTEBOOK, shopStateWith } from '../core/fixtures';
import type { Snapshot } from '../core/report';
import { createHttpClient, createLocalClient } from './api';
import type { KeyValueStorage } from './api';

function memoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('browser client', () => {
  it('keeps demo state between reloads and can reset it', async () => {
    const ctx = fixedContext();
    const seed = shopStateWith([{ ...NOTEBOOK, onHand: 5 }], ctx);
    const storage = memoryStorage();

    const client = createLocalClient(seed, storage, ctx);
    const created = await client.placeOrder({ customer: 'Nour H.', lines: [{ sku: NOTEBOOK.sku, quantity: 2 }] });
    expect(created.orders).toHaveLength(1);

    const reloaded = createLocalClient(seed, storage, ctx);
    expect((await reloaded.load()).orders).toHaveLength(1);

    const reset = await reloaded.reset();
    expect(reset.orders).toHaveLength(0);
    expect(reset.products[0]?.onHand).toBe(5);
  });

  it('surfaces a domain error as a readable message', async () => {
    const client = createLocalClient(shopStateWith([{ ...MUG, onHand: 1 }], fixedContext()), memoryStorage());

    await expect(client.restock(MUG.sku, -1)).rejects.toThrow('whole number above zero');
  });
});

describe('http client', () => {
  const snapshot = {
    products: [],
    orders: [],
    movements: [],
    metrics: {},
    ledger: { ok: true, problems: [] },
  } as unknown as Snapshot;

  it('reads the snapshot the API returns', async () => {
    const fetchOk = (async () =>
      new Response(JSON.stringify({ snapshot }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as unknown as typeof fetch;

    const client = createHttpClient('https://api.example/', fetchOk);

    expect((await client.load()).ledger.ok).toBe(true);
  });

  it('turns an API error into a thrown message', async () => {
    const fetchFail = (async () =>
      new Response(JSON.stringify({ error: { code: 'order_status', message: 'SO-1001 is already fully allocated.' } }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      })) as unknown as typeof fetch;

    const client = createHttpClient('https://api.example', fetchFail);

    await expect(client.allocate('ord_1')).rejects.toThrow('SO-1001 is already fully allocated.');
  });
});
