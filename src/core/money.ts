/** Money is stored as an integer number of minor units (piasters). Never as a float. */
export type Minor = number;

export const MINOR_PER_UNIT = 100;

export function assertMinor(value: number): Minor {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`Money must be a whole number of minor units, received ${value}`);
  }
  return value;
}

export function toMinor(amount: number): Minor {
  if (!Number.isFinite(amount)) {
    throw new RangeError(`Cannot convert ${amount} to money`);
  }
  return assertMinor(Math.round(amount * MINOR_PER_UNIT));
}

export function toUnits(minor: Minor): number {
  return assertMinor(minor) / MINOR_PER_UNIT;
}

export function multiplyMoney(unitPriceMinor: Minor, quantity: number): Minor {
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new RangeError(`Quantity must be a whole number of zero or more, received ${quantity}`);
  }
  return assertMinor(assertMinor(unitPriceMinor) * quantity);
}

export function sumMoney(values: readonly Minor[]): Minor {
  return values.reduce<Minor>((total, value) => assertMinor(total + assertMinor(value)), 0);
}

/** Deterministic formatting: grouping is always en-US, so output does not depend on the ICU build. */
export function formatMoney(minor: Minor, currency = 'EGP'): string {
  assertMinor(minor);
  const sign = minor < 0 ? '-' : '';
  const absolute = Math.abs(minor);
  const whole = Math.floor(absolute / MINOR_PER_UNIT).toLocaleString('en-US');
  const fraction = String(absolute % MINOR_PER_UNIT).padStart(2, '0');
  return `${sign}${whole}.${fraction} ${currency}`;
}

/** Compact form for dashboard tiles: 1.2k EGP, 18.4k EGP, 240 EGP. */
export function formatMoneyCompact(minor: Minor, currency = 'EGP'): string {
  assertMinor(minor);
  const units = Math.abs(minor) / MINOR_PER_UNIT;
  const sign = minor < 0 ? '-' : '';
  if (units >= 1000) {
    return `${sign}${(units / 1000).toFixed(1)}k ${currency}`;
  }
  return `${sign}${Math.round(units).toLocaleString('en-US')} ${currency}`;
}
