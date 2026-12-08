/**
 * Builds data/seed.json by running real domain operations, so the sample data set
 * satisfies the same invariants as live data (the movement log balances).
 */
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { fixedContext } from '../src/core/context';
import {
  allocateOrder,
  cancelOrder,
  createOrder,
  fulfilOrder,
  restockProduct,
  verifyLedger,
} from '../src/core/inventory';
import { buildSnapshot } from '../src/core/report';
import type { ShopState } from '../src/core/types';

const catalogue = [
  { sku: 'NB-01', name: 'A5 Dot Grid Notebook', priceMinor: 18_500, reorderPoint: 10, openingStock: 40 },
  { sku: 'PN-02', name: 'Brass Fountain Pen', priceMinor: 74_000, reorderPoint: 4, openingStock: 9 },
  { sku: 'CD-03', name: 'Cedar Candle 220g', priceMinor: 32_000, reorderPoint: 8, openingStock: 26 },
  { sku: 'MG-04', name: 'Stoneware Mug', priceMinor: 21_000, reorderPoint: 12, openingStock: 30 },
  { sku: 'TT-05', name: 'Linen Tote Bag', priceMinor: 45_000, reorderPoint: 6, openingStock: 14 },
  { sku: 'WL-06', name: 'Leather Card Wallet', priceMinor: 88_000, reorderPoint: 5, openingStock: 3 },
  { sku: 'ST-07', name: 'Desk Organiser Set', priceMinor: 56_000, reorderPoint: 4, openingStock: 11 },
  { sku: 'GF-08', name: 'Gift Wrap Kit', priceMinor: 12_000, reorderPoint: 20, openingStock: 18 },
];

let state: ShopState = {
  products: catalogue.map((item) => ({
    sku: item.sku,
    name: item.name,
    priceMinor: item.priceMinor,
    currency: 'EGP',
    onHand: 0,
    reserved: 0,
    reorderPoint: item.reorderPoint,
  })),
  orders: [],
  movements: [],
  counters: { orders: 0 },
};

const ctx = fixedContext('2026-12-07T06:00:00.000Z', 12 * 60);

for (const item of catalogue) {
  state = restockProduct(state, item.sku, item.openingStock, ctx).state;
}

function place(customer: string, lines: readonly { sku: string; quantity: number }[]): string {
  const created = createOrder(state, { customer, lines: [...lines] }, ctx);
  state = created.state;
  return created.order.id;
}

for (const [customer, lines] of [
  ['Nour H.', [{ sku: 'NB-01', quantity: 2 }, { sku: 'CD-03', quantity: 1 }]],
  ['Salma K.', [{ sku: 'CD-03', quantity: 3 }, { sku: 'ST-07', quantity: 1 }]],
] as const) {
  const id = place(customer, lines);
  state = allocateOrder(state, id, ctx).state;
  state = fulfilOrder(state, id, ctx).state;
}

const allocatedId = place('Youssef A.', [{ sku: 'MG-04', quantity: 4 }, { sku: 'TT-05', quantity: 1 }]);
state = allocateOrder(state, allocatedId, ctx).state;

const partialId = place('Mariam S.', [{ sku: 'WL-06', quantity: 5 }]);
state = allocateOrder(state, partialId, ctx).state;

const cancelledId = place('Karim T.', [{ sku: 'PN-02', quantity: 1 }, { sku: 'TT-05', quantity: 2 }]);
state = allocateOrder(state, cancelledId, ctx).state;
state = cancelOrder(state, cancelledId, ctx).state;

place('Omar F.', [{ sku: 'GF-08', quantity: 6 }, { sku: 'NB-01', quantity: 1 }]);
place('Hana M.', [{ sku: 'MG-04', quantity: 6 }]);

const check = verifyLedger(state);
if (!check.ok) {
  throw new Error(`Seed data is inconsistent: ${check.problems.join('; ')}`);
}

const target = fileURLToPath(new URL('../data/seed.json', import.meta.url));
await writeFile(target, `${JSON.stringify(state, null, 2)}\n`, 'utf8');

const snapshot = buildSnapshot(state);
console.log(`seed.json: ${state.products.length} products, ${state.orders.length} orders, ${state.movements.length} movements`);
console.log('metrics', snapshot.metrics);
console.log('low stock', snapshot.products.filter((product) => product.lowStock).map((product) => product.sku).join(', '));
console.log('statuses', snapshot.orders.map((order) => `${order.reference}:${order.status}`).join(' '));
