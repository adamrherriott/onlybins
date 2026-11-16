import { describe, expect, it } from 'vitest';
import { parseBinboardPeriod } from '@/lib/binboard';

describe('Binboard period selection', () => {
  it('accepts each supported period', () => {
    for (const period of ['weekly', 'monthly', 'yearly', 'all']) expect(parseBinboardPeriod(period)).toBe(period);
  });
  it('defaults invalid periods to weekly', () => {
    expect(parseBinboardPeriod('invalid')).toBe('weekly');
    expect(parseBinboardPeriod(undefined)).toBe('weekly');
  });
});