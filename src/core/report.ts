import { available, isOpenStatus, orderTotalMinor, verifyLedger } from './inventory';
import type { LedgerCheck } from './inventory';
import type { Order, Product, ShopState, StockMovement } from './types';

export interface ProductView extends Product {
  available: number;
  lowStock: boolean;
  stockValueMinor: number;
}

export interface OrderView extends Order {
  totalMinor: number;
  units: number;
  allocatedUnits: number;
  shortfallUnits: number;
}

export interface Metrics {
  openOrders: number;
  unitsToPick: number;
  lowStockCount: number;
  stockValueMinor: number;
  openOrderValueMinor: number;
}

export interface Snapshot {
  generatedAt: string;
  products: ProductView[];
  orders: OrderView[];
  movements: StockMovement[];
  metrics: Metrics;
  ledger: LedgerCheck;
}

export function toProductView(product: Product): ProductView {
  const free = available(product);
  return {
    ...product,
    available: free,
    lowStock: free <= product.reorderPoint,
    stockValueMinor: product.onHand * product.priceMinor,
  };
}

export function toOrderView(order: Order): OrderView {
  const units = order.lines.reduce((total, line) => total + line.quantity, 0);
  const allocatedUnits = order.lines.reduce((total, line) => total + line.allocated, 0);
  return {
    ...order,
    totalMinor: orderTotalMinor(order),
    units,
    allocatedUnits,
    shortfallUnits: units - allocatedUnits,
  };
}

export function lowStockProducts(products: readonly ProductView[]): ProductView[] {
  return products
    .filter((product) => product.lowStock)
    .sort((left, right) => {
      const leftCoverage = left.available / Math.max(left.reorderPoint, 1);
      const rightCoverage = right.available / Math.max(right.reorderPoint, 1);
      return leftCoverage - rightCoverage || left.sku.localeCompare(right.sku);
    });
}

export function buildSnapshot(state: ShopState, generatedAt = new Date().toISOString()): Snapshot {
  const products = state.products.map(toProductView);
  const orders = state.orders.map(toOrderView);
  const open = orders.filter((order) => isOpenStatus(order.status));

  return {
    generatedAt,
    products,
    orders,
    movements: state.movements,
    metrics: {
      openOrders: open.length,
      unitsToPick: open.reduce((total, order) => total + order.allocatedUnits, 0),
      lowStockCount: products.filter((product) => product.lowStock).length,
      stockValueMinor: products.reduce((total, product) => total + product.stockValueMinor, 0),
      openOrderValueMinor: open.reduce((total, order) => total + order.totalMinor, 0),
    },
    ledger: verifyLedger(state),
  };
}
