import { fixedContext } from './context';
import type { DomainContext } from './context';
import { restockProduct } from './inventory';
import type { ShopState } from './types';

export interface ProductSpec {
  sku: string;
  name: string;
  priceMinor: number;
  reorderPoint: number;
  onHand?: number;
}

export function shopStateWith(specs: readonly ProductSpec[], ctx: DomainContext = fixedContext()): ShopState {
  let state: ShopState = {
    products: specs.map((spec) => ({
      sku: spec.sku,
      name: spec.name,
      priceMinor: spec.priceMinor,
      currency: 'EGP',
      onHand: 0,
      reserved: 0,
      reorderPoint: spec.reorderPoint,
    })),
    orders: [],
    movements: [],
    counters: { orders: 0 },
  };

  for (const spec of specs) {
    if (spec.onHand && spec.onHand > 0) {
      state = restockProduct(state, spec.sku, spec.onHand, ctx).state;
    }
  }

  return state;
}

export const NOTEBOOK = { sku: 'NB-01', name: 'A5 Dot Grid Notebook', priceMinor: 18_500, reorderPoint: 10 };
export const MUG = { sku: 'MG-04', name: 'Stoneware Mug', priceMinor: 21_000, reorderPoint: 4 };
