import type { OrderStatus } from '../../core/types';
import { statusLabel } from '../format';
import { useLang } from '../i18n';

const tone: Record<OrderStatus, string> = {
  pending: 'neutral',
  partially_allocated: 'warn',
  allocated: 'info',
  fulfilled: 'ok',
  cancelled: 'muted',
};

export function StatusPill({ status }: { status: OrderStatus }) {
  const { lang } = useLang();
  return <span className={`pill pill--${tone[status]}`}>{statusLabel(status, lang)}</span>;
}
