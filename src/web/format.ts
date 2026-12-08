import { MINOR_PER_UNIT } from '../core/money';
import type { MovementReason, OrderStatus, StockMovement } from '../core/types';
import type { Lang } from './i18n';
import { translate } from './i18n';

export function statusLabel(status: OrderStatus, lang: Lang): string {
  return translate(lang, `status.${status}`);
}

export function reasonLabel(reason: MovementReason, lang: Lang): string {
  return translate(lang, `reason.${reason}`);
}

export function formatWhen(iso: string, lang: Lang): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
  return date.toLocaleString(locale, {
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

const currencyOf = (lang: Lang) => (lang === 'ar' ? 'ج.م' : 'EGP');

/** Money is integer minor units in the domain; only the label changes per language. */
export function money(minor: number, lang: Lang): string {
  const absolute = Math.abs(minor);
  const whole = Math.floor(absolute / MINOR_PER_UNIT).toLocaleString('en-US');
  const fraction = String(absolute % MINOR_PER_UNIT).padStart(2, '0');
  const sign = minor < 0 ? '-' : '';
  return `${sign}${whole}.${fraction} ${currencyOf(lang)}`;
}

export function moneyCompact(minor: number, lang: Lang): string {
  const units = Math.abs(minor) / MINOR_PER_UNIT;
  const sign = minor < 0 ? '-' : '';
  if (units >= 1000) {
    const thousands = (units / 1000).toFixed(1);
    return lang === 'ar' ? `${sign}${thousands} ألف ${currencyOf(lang)}` : `${sign}${thousands}k ${currencyOf(lang)}`;
  }
  return `${sign}${Math.round(units).toLocaleString('en-US')} ${currencyOf(lang)}`;
}

/** The ledger stores an English audit note; the UI rebuilds it in the reader's language. */
export function movementNote(
  movement: StockMovement,
  reference: string | null,
  lang: Lang,
): string {
  const units =
    movement.reason === 'restock'
      ? Math.abs(movement.deltaOnHand)
      : Math.abs(movement.deltaReserved) || Math.abs(movement.deltaOnHand);
  const vars = { n: units, ref: reference ?? '' };
  switch (movement.reason) {
    case 'restock':
      return translate(lang, 'note.restock', vars);
    case 'allocation':
      return translate(lang, 'note.allocation', vars);
    case 'release':
      return translate(lang, 'note.release', vars);
    case 'fulfilment':
      return translate(lang, 'note.fulfilment', vars);
  }
}
