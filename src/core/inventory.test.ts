import { describe, expect, it } from 'vitest';
import { fixedContext } from './context';
import type { DomainErrorCode } from './errors';
import { isDomainError } from './errors';
import { MUG, NOTEBOOK, shopStateWith } from './fixtures';
import {
  allocateOrder,
  available,
  cancelOrder,
  createOrder,
  findOrder,
  findProduct,
  fulfilOrder,
  pickList,
  restockProduct,
  verifyLedger,
} from './inventory';
import type { ShopState } from './types';

function expectDomainError(run: () => unknown, code: DomainErrorCode): void {
  try {
    run();
  } catch (error) {
    expect(isDomainError(error), `expected a DomainError, got ${String(error)}`).toBe(true);
    if (isDomainError(error)) {
      expect(error.code).toBe(code);
    }
    return;
  }
  throw new Error(`expected a DomainError with code ${code}, nothing was thrown`);
}

function baseState(): ShopState {
  return shopStateWith(
    [
      { ...NOTEBOOK, onHand: 12 },
      { ...MUG, onHand: 3 },
    ],
    fixedContext(),
  );
}

describe('order allocation', () => {
  it('reserves stock and marks the order allocated when stock covers it', () => {
    const ctx = fixedContext();
    let state = baseState();
    const created = createOrder(state, { customer: 'Nour H.', lines: [{ sku: NOTEBOOK.sku, quantity: 2 }] }, ctx);
    state = created.state;

    const result = allocateOrder(state, created.order.id, ctx);

    expect(result.shortfalls).toEqual([]);
    expect(result.order.status).toBe('allocated');
    expect(findProduct(result.state, NOTEBOOK.sku)?.reserved).toBe(2);
    expect(available(findProduct(result.state, NOTEBOOK.sku)!)).toBe(10);
  });

  it('never reserves more than is free and reports the shortfall', () => {
    const ctx = fixedContext();
    let state = baseState();
    const created = createOrder(state, { customer: 'Youssef A.', lines: [{ sku: MUG.sku, quantity: 5 }] }, ctx);
    state = created.state;

    const result = allocateOrder(state, created.order.id, ctx);

    expect(result.order.status).toBe('partially_allocated');
    expect(result.shortfalls).toEqual([{ sku: MUG.sku, requested: 5, allocated: 3, missing: 2 }]);
    expect(findProduct(result.state, MUG.sku)?.reserved).toBe(3);
    expect(available(findProduct(result.state, MUG.sku)!)).toBe(0);
  });

  it('treats stock reserved by other orders as unavailable', () => {
    const ctx = fixedContext();
    let state = baseState();
    const first = createOrder(state, { customer: 'A', lines: [{ sku: MUG.sku, quantity: 2 }] }, ctx);
    state = allocateOrder(first.state, first.order.id, ctx).state;
    const second = createOrder(state, { customer: 'B', lines: [{ sku: MUG.sku, quantity: 2 }] }, ctx);

    const result = allocateOrder(second.state, second.order.id, ctx);

    expect(result.shortfalls).toEqual([{ sku: MUG.sku, requested: 2, allocated: 1, missing: 1 }]);
    expect(findProduct(result.state, MUG.sku)?.reserved).toBe(3);
  });

  it('re-allocating a partial order only takes what is still missing', () => {
    const ctx = fixedContext();
    let state = baseState();
    const created = createOrder(state, { customer: 'Mariam S.', lines: [{ sku: MUG.sku, quantity: 5 }] }, ctx);
    const partial = allocateOrder(created.state, created.order.id, ctx);
    const restocked = restockProduct(partial.state, MUG.sku, 4, ctx);

    const result = allocateOrder(restocked.state, created.order.id, ctx);

    expect(result.shortfalls).toEqual([]);
    expect(result.order.status).toBe('allocated');
    expect(result.order.lines[0]?.allocated).toBe(5);
    expect(findProduct(result.state, MUG.sku)?.reserved).toBe(5);
  });

  it('refuses to allocate the same order twice', () => {
    const ctx = fixedContext();
    const created = createOrder(baseState(), { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 1 }] }, ctx);
    const allocated = allocateOrder(created.state, created.order.id, ctx);

    expectDomainError(() => allocateOrder(allocated.state, created.order.id, ctx), 'order_status');
  });

  it('refuses to allocate a cancelled order', () => {
    const ctx = fixedContext();
    const created = createOrder(baseState(), { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 1 }] }, ctx);
    const cancelled = cancelOrder(created.state, created.order.id, ctx);

    expectDomainError(() => allocateOrder(cancelled.state, created.order.id, ctx), 'order_status');
  });

  it('reports an unknown order instead of guessing', () => {
    expectDomainError(() => allocateOrder(baseState(), 'ord_missing', fixedContext()), 'order_not_found');
  });

  it('leaves the input state untouched', () => {
    const ctx = fixedContext();
    const state = baseState();
    const created = createOrder(state, { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 4 }] }, ctx);

    allocateOrder(created.state, created.order.id, ctx);

    expect(state.orders).toHaveLength(0);
    expect(findProduct(state, NOTEBOOK.sku)?.reserved).toBe(0);
  });
});

describe('fulfilment', () => {
  it('moves reserved units out of stock', () => {
    const ctx = fixedContext();
    const created = createOrder(baseState(), { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 2 }] }, ctx);
    const allocated = allocateOrder(created.state, created.order.id, ctx);

    const result = fulfilOrder(allocated.state, created.order.id, ctx);

    expect(result.order.status).toBe('fulfilled');
    expect(result.order.fulfilledAt).not.toBeNull();
    const product = findProduct(result.state, NOTEBOOK.sku)!;
    expect(product.onHand).toBe(10);
    expect(product.reserved).toBe(0);
  });

  it('refuses to ship an order that is only partly allocated', () => {
    const ctx = fixedContext();
    const created = createOrder(baseState(), { customer: 'A', lines: [{ sku: MUG.sku, quantity: 5 }] }, ctx);
    const partial = allocateOrder(created.state, created.order.id, ctx);

    expectDomainError(() => fulfilOrder(partial.state, created.order.id, ctx), 'order_status');
  });

  it('refuses to ship the same order twice', () => {
    const ctx = fixedContext();
    const created = createOrder(baseState(), { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 1 }] }, ctx);
    const allocated = allocateOrder(created.state, created.order.id, ctx);
    const fulfilled = fulfilOrder(allocated.state, created.order.id, ctx);

    expectDomainError(() => fulfilOrder(fulfilled.state, created.order.id, ctx), 'order_status');
  });
});

describe('cancellation', () => {
  it('returns reservations to free stock', () => {
    const ctx = fixedContext();
    const created = createOrder(baseState(), { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 4 }] }, ctx);
    const allocated = allocateOrder(created.state, created.order.id, ctx);

    const result = cancelOrder(allocated.state, created.order.id, ctx);

    expect(result.order.status).toBe('cancelled');
    expect(result.order.lines[0]?.allocated).toBe(0);
    expect(available(findProduct(result.state, NOTEBOOK.sku)!)).toBe(12);
  });

  it('refuses to cancel an order that already shipped', () => {
    const ctx = fixedContext();
    const created = createOrder(baseState(), { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 1 }] }, ctx);
    const allocated = allocateOrder(created.state, created.order.id, ctx);
    const fulfilled = fulfilOrder(allocated.state, created.order.id, ctx);

    expectDomainError(() => cancelOrder(fulfilled.state, created.order.id, ctx), 'order_status');
  });
});

describe('restock', () => {
  it('adds stock and writes a movement', () => {
    const ctx = fixedContext();
    const result = restockProduct(baseState(), MUG.sku, 10, ctx);

    expect(findProduct(result.state, MUG.sku)?.onHand).toBe(13);
    expect(result.state.movements[0]).toMatchObject({ sku: MUG.sku, deltaOnHand: 10, reason: 'restock' });
  });

  it('rejects zero, negative and fractional quantities', () => {
    for (const quantity of [0, -3, 2.5, Number.NaN]) {
      expectDomainError(() => restockProduct(baseState(), MUG.sku, quantity, fixedContext()), 'invalid_quantity');
    }
  });

  it('rejects an unknown SKU', () => {
    expectDomainError(() => restockProduct(baseState(), 'NOPE-99', 3, fixedContext()), 'product_not_found');
  });
});

describe('order creation', () => {
  it('captures the price at the time of the order and numbers orders in sequence', () => {
    const ctx = fixedContext();
    const first = createOrder(baseState(), { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 1 }] }, ctx);
    const second = createOrder(first.state, { customer: 'B', lines: [{ sku: MUG.sku, quantity: 2 }] }, ctx);

    expect(first.order.reference).toBe('SO-1001');
    expect(second.order.reference).toBe('SO-1002');
    expect(second.order.lines[0]?.unitPriceMinor).toBe(MUG.priceMinor);
    expect(second.state.orders[0]?.customer).toBe('B');
  });

  it('rejects unknown SKUs, duplicate lines, empty orders and bad quantities', () => {
    const ctx = fixedContext();
    expectDomainError(() => createOrder(baseState(), { customer: 'A', lines: [{ sku: 'NOPE-1', quantity: 1 }] }, ctx), 'product_not_found');
    expectDomainError(
      () =>
        createOrder(
          baseState(),
          { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 1 }, { sku: NOTEBOOK.sku, quantity: 2 }] },
          ctx,
        ),
      'invalid_input',
    );
    expectDomainError(() => createOrder(baseState(), { customer: 'A', lines: [] }, ctx), 'invalid_input');
    expectDomainError(() => createOrder(baseState(), { customer: '  ', lines: [{ sku: NOTEBOOK.sku, quantity: 1 }] }, ctx), 'invalid_input');
    expectDomainError(() => createOrder(baseState(), { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 0 }] }, ctx), 'invalid_quantity');
  });
});

describe('warehouse views', () => {
  it('aggregates the pick list across open orders only', () => {
    const ctx = fixedContext();
    let state = baseState();
    const first = createOrder(state, { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 2 }, { sku: MUG.sku, quantity: 1 }] }, ctx);
    state = allocateOrder(first.state, first.order.id, ctx).state;
    const second = createOrder(state, { customer: 'B', lines: [{ sku: NOTEBOOK.sku, quantity: 3 }] }, ctx);
    state = allocateOrder(second.state, second.order.id, ctx).state;
    const shipped = fulfilOrder(state, first.order.id, ctx);
    state = shipped.state;
    const pending = createOrder(state, { customer: 'C', lines: [{ sku: NOTEBOOK.sku, quantity: 1 }] }, ctx);
    state = pending.state;

    expect(pickList(state)).toEqual([{ sku: NOTEBOOK.sku, name: NOTEBOOK.name, quantity: 3 }]);
  });

  it('keeps the movement log in balance through a mixed sequence', () => {
    const ctx = fixedContext();
    let state = baseState();
    const created = createOrder(state, { customer: 'A', lines: [{ sku: NOTEBOOK.sku, quantity: 2 }, { sku: MUG.sku, quantity: 3 }] }, ctx);
    state = created.state;
    state = allocateOrder(state, created.order.id, ctx).state;
    state = fulfilOrder(state, created.order.id, ctx).state;
    const second = createOrder(state, { customer: 'B', lines: [{ sku: MUG.sku, quantity: 1 }] }, ctx);
    state = cancelOrder(allocateOrder(second.state, second.order.id, ctx).state, second.order.id, ctx).state;
    state = restockProduct(state, MUG.sku, 6, ctx).state;

    const check = verifyLedger(state);

    expect(check.problems).toEqual([]);
    expect(check.ok).toBe(true);
    expect(findOrder(state, created.order.id)?.status).toBe('fulfilled');
  });

  it('catches a stock number that the log cannot explain', () => {
    const state = baseState();
    const product = findProduct(state, MUG.sku)!;
    product.onHand += 5;

    const check = verifyLedger(state);

    expect(check.ok).toBe(false);
    expect(check.problems[0]).toContain(MUG.sku);
  });
});
