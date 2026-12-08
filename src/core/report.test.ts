import { describe, expect, it } from 'vitest';
import { fixedContext } from './context';
import { MUG, NOTEBOOK, shopStateWith } from './fixtures';
import { allocateOrder, createOrder, fulfilOrder } from './inventory';
import { buildSnapshot, lowStockProducts } from './report';

function shop() {
  const ctx = fixedContext();
  let state = shopStateWith(
    [
      { ...NOTEBOOK, onHand: 6 },
      { ...MUG, onHand: 1 },
      { sku: 'TT-05', name: 'Linen Tote Bag', priceMinor: 45_000, reorderPoint: 2, onHand: 9 },
    ],
    ctx,
  );
  const open = createOrder(state, { customer: 'Nour H.', lines: [{ sku: NOTEBOOK.sku, quantity: 2 }, { sku: MUG.sku, quantity: 1 }] }, ctx);
  state = allocateOrder(open.state, open.order.id, ctx).state;
  const shipped = createOrder(state, { customer: 'Omar F.', lines: [{ sku: 'TT-05', quantity: 2 }] }, ctx);
  state = allocateOrder(shipped.state, shipped.order.id, ctx).state;
  state = fulfilOrder(state, shipped.order.id, ctx).state;
  const pending = createOrder(state, { customer: 'Hana M.', lines: [{ sku: MUG.sku, quantity: 3 }] }, ctx);
  return { state: pending.state, ctx, openId: open.order.id, shippedId: shipped.order.id };
}

describe('snapshot', () => {
  it('summarises open work for the dashboard', () => {
    const { state } = shop();
    const snapshot = buildSnapshot(state, '2026-12-01T10:00:00.000Z');

    expect(snapshot.metrics.openOrders).toBe(2);
    expect(snapshot.metrics.unitsToPick).toBe(3);
    expect(snapshot.metrics.lowStockCount).toBe(2);
    expect(snapshot.metrics.stockValueMinor).toBe(6 * 18_500 + 1 * 21_000 + 7 * 45_000);
    expect(snapshot.ledger.ok).toBe(true);
  });

  it('adds available stock and flags to each product', () => {
    const { state } = shop();
    const snapshot = buildSnapshot(state);
    const mug = snapshot.products.find((product) => product.sku === MUG.sku)!;

    expect(mug.onHand).toBe(1);
    expect(mug.reserved).toBe(1);
    expect(mug.available).toBe(0);
    expect(mug.lowStock).toBe(true);
  });

  it('exposes order totals and shortfall per order', () => {
    const { state, openId } = shop();
    const snapshot = buildSnapshot(state);
    const open = snapshot.orders.find((order) => order.id === openId)!;

    expect(open.totalMinor).toBe(2 * NOTEBOOK.priceMinor + MUG.priceMinor);
    expect(open.units).toBe(3);
    expect(open.allocatedUnits).toBe(3);
    expect(open.shortfallUnits).toBe(0);
  });

  it('orders low stock by how far below the reorder point each item is', () => {
    const { state } = shop();
    const snapshot = buildSnapshot(state);

    expect(lowStockProducts(snapshot.products).map((product) => product.sku)).toEqual([MUG.sku, NOTEBOOK.sku]);
  });
});
