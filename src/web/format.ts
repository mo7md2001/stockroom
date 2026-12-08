import type { OrderStatus } from '../core/types';

export const statusLabel: Record<OrderStatus, string> = {
  pending: 'Pending',
  partially_allocated: 'Part allocated',
  allocated: 'Allocated',
  fulfilled: 'Fulfilled',
  cancelled: 'Cancelled',
};

export function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDelta(value: number): string {
  if (value === 0) {
    return '0';
  }
  return value > 0 ? `+${value}` : String(value);
}
