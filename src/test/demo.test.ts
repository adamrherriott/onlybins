import { describe, expect, it } from 'vitest';
import { canDecide, demoBins, validatePhoto } from '@/lib/demo';
const sample = demoBins[0];
if (!sample) throw new Error('Sample missing');
describe('OnlyBins demo rules', () => {
  it('allows a decision on an own approved submission', () => {
    const own = demoBins.find(bin => bin.username === 'binthere');
    if (!own) throw new Error('Own sample missing');
    expect(canDecide(own, {})).toBe(true);
  });
  it('excludes previously decided bins', () => {
    expect(canDecide(sample, { [sample.id]: 'pass' })).toBe(false);
  });
  it('does not show pending submissions for voting', () => {
    expect(canDecide({ ...sample, status: 'pending' }, {})).toBe(false);
  });
  it('accepts JPEG PNG and WebP at the 10 MB limit', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) expect(validatePhoto({ type, size: 10 * 1024 * 1024 })).toBeNull();
  });
  it('rejects photographs over 10 MB', () => {
    expect(validatePhoto({ type: 'image/jpeg', size: 10 * 1024 * 1024 + 1 })).not.toBeNull();
  });
  it('rejects other image formats', () => {
    expect(validatePhoto({ type: 'image/gif', size: 1000 })).not.toBeNull();
  });
});