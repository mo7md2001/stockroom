export type Sku = string;

export interface Product {
  sku: Sku;
  name: string;
  /** Unit price in minor units (piasters). Integer, never a float. */
  priceMinor: number;
  currency: string;
  onHand: number;
  reserved: number;
  reorderPoint: number;
}

export type OrderStatus = 'pending' | 'partially_allocated' | 'allocated' | 'fulfilled' | 'cancelled';

export interface OrderLine {
  sku: Sku;
  quantity: number;
  /** How much of `quantity` is currently reserved against stock. */
  allocated: number;
  /** Price captured when the order was placed, so later price edits do not rewrite history. */
  unitPriceMinor: number;
}

export interface Order {
  id: string;
  reference: string;
  customer: string;
  placedAt: string;
  status: OrderStatus;
  lines: OrderLine[];
  allocatedAt: string | null;
  fulfilledAt: string | null;
  cancelledAt: string | null;
}

export type MovementReason = 'restock' | 'allocation' | 'release' | 'fulfilment';

export interface StockMovement {
  id: string;
  at: string;
  sku: Sku;
  deltaOnHand: number;
  deltaReserved: number;
  reason: MovementReason;
  orderId: string | null;
  note: string;
}

export interface ShopState {
  products: Product[];
  orders: Order[];
  /** Append only, newest first. */
  movements: StockMovement[];
  counters: { orders: number };
}

export interface NewOrderLineInput {
  sku: Sku;
  quantity: number;
}

export interface NewOrderInput {
  customer: string;
  lines: NewOrderLineInput[];
}
