export type VoteDecision = 'love' | 'pass';

export function swipeDecision(dx: number, dy: number): VoteDecision | null {
  if (Math.abs(dx) < 80 || Math.abs(dx) <= Math.abs(dy) * 1.3) return null;
  return dx > 0 ? 'love' : 'pass';
}

export function keyDecision(key: string): VoteDecision | null {
  return key === 'ArrowRight' ? 'love' : key === 'ArrowLeft' ? 'pass' : null;
}