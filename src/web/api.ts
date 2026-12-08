import { clone } from '../core/clone';
import { systemContext } from '../core/context';
import type { DomainContext } from '../core/context';
import { allocateOrder, cancelOrder, createOrder, fulfilOrder, restockProduct } from '../core/inventory';
import { buildSnapshot } from '../core/report';
import type { Snapshot } from '../core/report';
import type { NewOrderInput, ShopState } from '../core/types';
import seedData from '../../data/seed.json';

export const STORAGE_KEY = 'stockroom.state.v1';

export interface ShopClient {
  load(): Promise<Snapshot>;
  placeOrder(input: NewOrderInput): Promise<Snapshot>;
  allocate(orderId: string): Promise<Snapshot>;
  fulfil(orderId: string): Promise<Snapshot>;
  cancel(orderId: string): Promise<Snapshot>;
  restock(sku: string, quantity: number): Promise<Snapshot>;
  reset(): Promise<Snapshot>;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const seedState = seedData as unknown as ShopState;

/**
 * Browser client: runs the same domain code as the API, with state kept in
 * localStorage so the deployed demo works without a server.
 */
export function createLocalClient(
  seed: ShopState,
  storage: KeyValueStorage,
  ctx: DomainContext = systemContext(),
): ShopClient {
  let state = load();

  function load(): ShopState {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return clone(seed);
    }
    try {
      return JSON.parse(raw) as ShopState;
    } catch {
      return clone(seed);
    }
  }

  function commit(next: ShopState): Snapshot {
    state = next;
    storage.setItem(STORAGE_KEY, JSON.stringify(next));
    return buildSnapshot(next);
  }

  return {
    load: async () => buildSnapshot(state),
    placeOrder: async (input) => commit(createOrder(state, input, ctx).state),
    allocate: async (orderId) => commit(allocateOrder(state, orderId, ctx).state),
    fulfil: async (orderId) => commit(fulfilOrder(state, orderId, ctx).state),
    cancel: async (orderId) => commit(cancelOrder(state, orderId, ctx).state),
    restock: async (sku, quantity) => commit(restockProduct(state, sku, quantity, ctx).state),
    reset: async () => {
      storage.removeItem(STORAGE_KEY);
      state = clone(seed);
      return buildSnapshot(state);
    },
  };
}

export function createHttpClient(baseUrl: string, fetchImpl: typeof fetch = fetch): ShopClient {
  const root = baseUrl.replace(/\/+$/, '');

  async function call(path: string, init?: RequestInit): Promise<Snapshot> {
    const response = await fetchImpl(`${root}${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
    });
    const body = (await response.json().catch(() => null)) as
      | { snapshot?: Snapshot; error?: { message?: string } }
      | null;
    if (!response.ok) {
      throw new Error(body?.error?.message ?? `The server answered with status ${response.status}.`);
    }
    if (!body?.snapshot) {
      throw new Error('The server answered without a snapshot.');
    }
    return body.snapshot;
  }

  const post = (path: string, payload?: unknown) =>
    call(path, { method: 'POST', body: payload === undefined ? undefined : JSON.stringify(payload) });

  return {
    load: () => call('/api/state'),
    placeOrder: (input) => post('/api/orders', input),
    allocate: (orderId) => post(`/api/orders/${encodeURIComponent(orderId)}/allocate`),
    fulfil: (orderId) => post(`/api/orders/${encodeURIComponent(orderId)}/fulfil`),
    cancel: (orderId) => post(`/api/orders/${encodeURIComponent(orderId)}/cancel`),
    restock: (sku, quantity) => post(`/api/products/${encodeURIComponent(sku)}/restock`, { quantity }),
    reset: () => Promise.reject(new Error('Reset is only available in the browser demo.')),
  };
}

export function createClient(): ShopClient {
  const apiBase = import.meta.env.VITE_API_BASE;
  if (typeof apiBase === 'string' && apiBase.length > 0) {
    return createHttpClient(apiBase);
  }
  return createLocalClient(seedState, window.localStorage);
}
