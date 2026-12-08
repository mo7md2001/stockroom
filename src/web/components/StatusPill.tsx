import type { OrderStatus } from '../../core/types';
import { statusLabel } from '../format';

const tone: Record<OrderStatus, string> = {
  pending: 'neutral',
  partially_allocated: 'warn',
  allocated: 'info',
  fulfilled: 'ok',
  cancelled: 'muted',
};

export function StatusPill({ status }: { status: OrderStatus }) {
  return <span className={`pill pill--${tone[status]}`}>{statusLabel[status]}</span>;
}
