import { describe, expect, it } from 'vitest';
import { formatMoney, formatMoneyCompact, multiplyMoney, sumMoney, toMinor, toUnits } from './money';

describe('money', () => {
  it('formats minor units with grouping and two decimals', () => {
    expect(formatMoney(123_450)).toBe('1,234.50 EGP');
    expect(formatMoney(5)).toBe('0.05 EGP');
    expect(formatMoney(0)).toBe('0.00 EGP');
  });

  it('keeps the sign for negative amounts', () => {
    expect(formatMoney(-99_900)).toBe('-999.00 EGP');
  });

  it('rejects fractional minor units instead of silently rounding', () => {
    expect(() => formatMoney(12.5)).toThrow(RangeError);
    expect(() => formatMoney(Number.NaN)).toThrow(RangeError);
  });

  it('converts whole currency amounts to minor units', () => {
    expect(toMinor(185)).toBe(18_500);
    expect(toMinor(18.505)).toBe(1_851);
    expect(toUnits(18_500)).toBe(185);
  });

  it('multiplies and sums without floating point drift', () => {
    expect(multiplyMoney(18_500, 3)).toBe(55_500);
    expect(sumMoney([1, 2, 3])).toBe(6);
    expect(sumMoney([])).toBe(0);
    expect(() => multiplyMoney(18_500, 1.5)).toThrow(RangeError);
  });

  it('compacts large amounts for dashboard tiles', () => {
    expect(formatMoneyCompact(1_842_000)).toBe('18.4k EGP');
    expect(formatMoneyCompact(24_000)).toBe('240 EGP');
  });
});
