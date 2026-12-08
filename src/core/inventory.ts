import { clone } from './clone';
import type { DomainContext } from './context';
import { DomainError } from './errors';
import type {
  MovementReason,
  NewOrderInput,
  Order,
  OrderLine,
  Product,
  ShopState,
  StockMovement,
} from './types';

export const MAX_RESTOCK_QUANTITY = 100_000;

export function available(product: Product): number {
  return product.onHand - product.reserved;
}

export function findProduct(source: { products: Product[] }, sku: string): Product | undefined {
  return source.products.find((product) => product.sku === sku);
}

export function findOrder(state: ShopState, orderId: string): Order | undefined {
  return state.orders.find((order) => order.id === orderId || order.reference === orderId);
}

function requireProduct(state: ShopState, sku: string): Product {
  const product = findProduct(state, sku);
  if (!product) {
    throw new DomainError('product_not_found', `No product with SKU ${sku}.`);
  }
  return product;
}

function requireOrder(state: ShopState, orderId: string): Order {
  const order = findOrder(state, orderId);
  if (!order) {
    throw new DomainError('order_not_found', `No order ${orderId}.`);
  }
  return order;
}

function record(
  state: ShopState,
  ctx: DomainContext,
  entry: {
    sku: string;
    deltaOnHand: number;
    deltaReserved: number;
    reason: MovementReason;
    orderId: string | null;
    note: string;
  },
): StockMovement {
  const movement: StockMovement = {
    id: ctx.ids.next('mov'),
    at: ctx.clock.now(),
    sku: entry.sku,
    deltaOnHand: entry.deltaOnHand,
    deltaReserved: entry.deltaReserved,
    reason: entry.reason,
    orderId: entry.orderId,
    note: entry.note,
  };
  state.movements.unshift(movement);
  return movement;
}

export function isOpenStatus(status: Order['status']): boolean {
  return status === 'pending' || status === 'partially_allocated' || status === 'allocated';
}

export function orderTotalMinor(order: Order): number {
  return order.lines.reduce((total, line) => total + line.quantity * line.unitPriceMinor, 0);
}

export interface CreateOrderResult {
  state: ShopState;
  order: Order;
}

export function createOrder(state: ShopState, input: NewOrderInput, ctx: DomainContext): CreateOrderResult {
  const next = clone(state);
  const customer = input.customer.trim();
  if (customer.length === 0) {
    throw new DomainError('invalid_input', 'A customer name is required.');
  }
  if (customer.length > 120) {
    throw new DomainError('invalid_input', 'Customer name is longer than 120 characters.');
  }
  if (input.lines.length === 0) {
    throw new DomainError('invalid_input', 'An order needs at least one line.');
  }
  if (input.lines.length > 50) {
    throw new DomainError('invalid_input', 'An order cannot hold more than 50 lines.');
  }

  const seen = new Set<string>();
  const lines: OrderLine[] = [];
  for (const raw of input.lines) {
    if (!Number.isSafeInteger(raw.quantity) || raw.quantity <= 0) {
      throw new DomainError(
        'invalid_quantity',
        `Quantity for ${raw.sku} must be a whole number above zero.`,
      );
    }
    if (seen.has(raw.sku)) {
      throw new DomainError('invalid_input', `SKU ${raw.sku} appears more than once in this order.`);
    }
    seen.add(raw.sku);
    const product = requireProduct(next, raw.sku);
    lines.push({
      sku: product.sku,
      quantity: raw.quantity,
      allocated: 0,
      unitPriceMinor: product.priceMinor,
    });
  }

  next.counters.orders += 1;
  const order: Order = {
    id: ctx.ids.next('ord'),
    reference: `SO-${1000 + next.counters.orders}`,
    customer,
    placedAt: ctx.clock.now(),
    status: 'pending',
    lines,
    allocatedAt: null,
    fulfilledAt: null,
    cancelledAt: null,
  };
  next.orders.unshift(order);
  return { state: next, order };
}

export interface Shortfall {
  sku: string;
  requested: number;
  allocated: number;
  missing: number;
}

export interface AllocationResult {
  state: ShopState;
  order: Order;
  shortfalls: Shortfall[];
}

/**
 * Reserves stock for an order. Safe to run again on a partially allocated order:
 * it only takes what is still missing and only what is actually free.
 */
export function allocateOrder(state: ShopState, orderId: string, ctx: DomainContext): AllocationResult {
  const next = clone(state);
  const order = requireOrder(next, orderId);

  if (order.status === 'fulfilled' || order.status === 'cancelled') {
    throw new DomainError('order_status', `${order.reference} is ${order.status} and cannot be allocated.`);
  }
  if (order.status === 'allocated') {
    throw new DomainError('order_status', `${order.reference} is already fully allocated.`);
  }

  const shortfalls: Shortfall[] = [];
  for (const line of order.lines) {
    const product = requireProduct(next, line.sku);
    const outstanding = line.quantity - line.allocated;
    const free = Math.max(0, available(product));
    const take = Math.min(outstanding, free);
    if (take > 0) {
      line.allocated += take;
      product.reserved += take;
      record(next, ctx, {
        sku: product.sku,
        deltaOnHand: 0,
        deltaReserved: take,
        reason: 'allocation',
        orderId: order.id,
        note: `Reserved ${take} for ${order.reference}`,
      });
    }
    if (line.allocated < line.quantity) {
      shortfalls.push({
        sku: line.sku,
        requested: line.quantity,
        allocated: line.allocated,
        missing: line.quantity - line.allocated,
      });
    }
  }

  order.status = shortfalls.length === 0 ? 'allocated' : 'partially_allocated';
  order.allocatedAt = ctx.clock.now();
  return { state: next, order, shortfalls };
}

/** Moves reserved stock out of the warehouse. Only a fully allocated order can ship. */
export function fulfilOrder(state: ShopState, orderId: string, ctx: DomainContext): { state: ShopState; order: Order } {
  const next = clone(state);
  const order = requireOrder(next, orderId);

  if (order.status !== 'allocated') {
    throw new DomainError(
      'order_status',
      `${order.reference} must be fully allocated before it can be fulfilled (it is ${order.status}).`,
    );
  }

  for (const line of order.lines) {
    const product = requireProduct(next, line.sku);
    if (product.reserved < line.allocated || product.onHand < line.allocated) {
      throw new DomainError(
        'insufficient_stock',
        `Stock for ${line.sku} does not cover the reservation on ${order.reference}.`,
      );
    }
    product.onHand -= line.allocated;
    product.reserved -= line.allocated;
    record(next, ctx, {
      sku: product.sku,
      deltaOnHand: -line.allocated,
      deltaReserved: -line.allocated,
      reason: 'fulfilment',
      orderId: order.id,
      note: `Shipped ${line.allocated} on ${order.reference}`,
    });
  }

  order.status = 'fulfilled';
  order.fulfilledAt = ctx.clock.now();
  return { state: next, order };
}

/** Cancels an order and returns anything it had reserved to free stock. */
export function cancelOrder(state: ShopState, orderId: string, ctx: DomainContext): { state: ShopState; order: Order } {
  const next = clone(state);
  const order = requireOrder(next, orderId);

  if (order.status === 'fulfilled') {
    throw new DomainError('order_status', `${order.reference} has already shipped and cannot be cancelled.`);
  }
  if (order.status === 'cancelled') {
    throw new DomainError('order_status', `${order.reference} is already cancelled.`);
  }

  for (const line of order.lines) {
    if (line.allocated === 0) {
      continue;
    }
    const product = requireProduct(next, line.sku);
    product.reserved -= line.allocated;
    record(next, ctx, {
      sku: product.sku,
      deltaOnHand: 0,
      deltaReserved: -line.allocated,
      reason: 'release',
      orderId: order.id,
      note: `Released ${line.allocated} from ${order.reference}`,
    });
    line.allocated = 0;
  }

  order.status = 'cancelled';
  order.cancelledAt = ctx.clock.now();
  return { state: next, order };
}

export function restockProduct(
  state: ShopState,
  sku: string,
  quantity: number,
  ctx: DomainContext,
): { state: ShopState; product: Product } {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new DomainError('invalid_quantity', 'Restock quantity must be a whole number above zero.');
  }
  if (quantity > MAX_RESTOCK_QUANTITY) {
    throw new DomainError('invalid_quantity', `A single restock is limited to ${MAX_RESTOCK_QUANTITY} units.`);
  }

  const next = clone(state);
  const product = requireProduct(next, sku);
  product.onHand += quantity;
  record(next, ctx, {
    sku: product.sku,
    deltaOnHand: quantity,
    deltaReserved: 0,
    reason: 'restock',
    orderId: null,
    note: `Received ${quantity} units`,
  });
  return { state: next, product };
}

export interface PickLine {
  sku: string;
  name: string;
  quantity: number;
}

export interface PickSource {
  products: Product[];
  orders: Order[];
}

/** What the warehouse should physically pick right now, aggregated across open orders. */
export function pickList(source: PickSource): PickLine[] {
  const totals = new Map<string, number>();
  for (const order of source.orders) {
    if (!isOpenStatus(order.status)) {
      continue;
    }
    for (const line of order.lines) {
      if (line.allocated === 0) {
        continue;
      }
      totals.set(line.sku, (totals.get(line.sku) ?? 0) + line.allocated);
    }
  }
  return [...totals.entries()]
    .map(([sku, quantity]) => {
      const product = findProduct(source, sku);
      return { sku, name: product?.name ?? sku, quantity };
    })
    .sort((left, right) => right.quantity - left.quantity || left.sku.localeCompare(right.sku));
}

export interface LedgerCheck {
  ok: boolean;
  problems: string[];
}

/** Every stock number must be explainable by the movement log. */
export function verifyLedger(state: ShopState): LedgerCheck {
  const problems: string[] = [];
  const balances = new Map<string, { onHand: number; reserved: number }>();

  for (const movement of state.movements) {
    const balance = balances.get(movement.sku) ?? { onHand: 0, reserved: 0 };
    balance.onHand += movement.deltaOnHand;
    balance.reserved += movement.deltaReserved;
    balances.set(movement.sku, balance);
  }

  for (const product of state.products) {
    const balance = balances.get(product.sku) ?? { onHand: 0, reserved: 0 };
    if (balance.onHand !== product.onHand) {
      problems.push(`${product.sku}: ledger says on hand ${balance.onHand}, product says ${product.onHand}`);
    }
    if (balance.reserved !== product.reserved) {
      problems.push(`${product.sku}: ledger says reserved ${balance.reserved}, product says ${product.reserved}`);
    }
    if (product.onHand < 0 || product.reserved < 0) {
      problems.push(`${product.sku}: negative stock (on hand ${product.onHand}, reserved ${product.reserved})`);
    }
    if (product.reserved > product.onHand) {
      problems.push(`${product.sku}: reserved ${product.reserved} exceeds on hand ${product.onHand}`);
    }
  }

  for (const sku of balances.keys()) {
    if (!state.products.some((product) => product.sku === sku)) {
      problems.push(`${sku}: movements exist for a product that is not in the catalogue`);
    }
  }

  return { ok: problems.length === 0, problems };
}
