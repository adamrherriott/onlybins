import { describe, expect, it } from 'vitest';
import { keyDecision, swipeDecision } from '@/lib/voting';

describe('Discover decisions', () => {
  it('maps a right swipe to Love', () => { expect(swipeDecision(100, 10)).toBe('love'); });
  it('maps a left swipe to Pass', () => { expect(swipeDecision(-100, 10)).toBe('pass'); });
  it('uses the release direction after reversing a drag', () => { expect(swipeDecision(-85, 0)).toBe('pass'); });
  it('snaps a short release back without a vote', () => { expect(swipeDecision(79, 0)).toBeNull(); });
  it('does not vote from taps or vertical scrolling', () => {
    expect(swipeDecision(20, 0)).toBeNull();
    expect(swipeDecision(90, 110)).toBeNull();
  });
  it('maps right arrow to Love', () => { expect(keyDecision('ArrowRight')).toBe('love'); });
  it('maps left arrow to Pass', () => { expect(keyDecision('ArrowLeft')).toBe('pass'); });
  it('ignores unrelated keys', () => { expect(keyDecision('Tab')).toBeNull(); });
});