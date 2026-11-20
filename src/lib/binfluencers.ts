import type { BinboardPeriod } from './binboard';

export const binfluencersSorts = [
  { value: 'lover', label: 'Bin Lover' },
  { value: 'shared', label: 'Love Shared' },
  { value: 'loves', label: 'Most loved' },
  { value: 'bins', label: 'Most bins' },
] as const;
export type BinfluencersSort = (typeof binfluencersSorts)[number]['value'];
export type BinfluencerCandidate = {
  id: string;
  username: string;
  avatarPath?: string;
  binCount: number;
  loveCount: number;
  passCount: number;
  votedLoveCount: number;
  votedPassCount: number;
};
export type BinfluencerRow = Omit<BinfluencerCandidate, 'id'> & { rank: number; score: number };

export function parseBinfluencersSort(value: unknown): BinfluencersSort {
  return value === 'bins' || value === 'shared' || value === 'lover' ? value : 'loves';
}

export function binfluencersWindow(period: BinboardPeriod, now = new Date()) {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  if (period === 'weekly') start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  if (period === 'monthly') start.setUTCDate(1);
  if (period === 'yearly') start.setUTCMonth(0, 1);
  return { startAt: period === 'all' ? null : start.toISOString(), asOf: now.toISOString() };
}

export function rankBinfluencers(candidates: BinfluencerCandidate[], sort: BinfluencersSort): BinfluencerRow[] {
  const value = (row: BinfluencerCandidate) => {
    switch (sort) {
      case 'bins': return row.binCount;
      case 'shared': return row.votedLoveCount + row.votedPassCount;
      case 'lover': return 2 * row.binCount + row.votedLoveCount + row.votedPassCount + row.loveCount - row.passCount;
      default: return row.loveCount;
    }
  };
  return candidates.filter(row => sort === 'lover'
    ? row.binCount + row.votedLoveCount + row.votedPassCount + row.loveCount + row.passCount > 0
    : value(row) > 0)
    .sort((a, b) => value(b) - value(a) || a.username.localeCompare(b.username) || a.id.localeCompare(b.id))
    .slice(0, 100)
    .map((row, index, rows) => ({
      rank: index > 0 && value(row) === value(rows[index - 1]!)
        ? rows.slice(0, index).findIndex(previous => value(previous) === value(row)) + 1
        : index + 1,
      username: row.username,
      binCount: row.binCount,
      loveCount: row.loveCount,
      passCount: row.passCount,
      votedLoveCount: row.votedLoveCount,
      votedPassCount: row.votedPassCount,
      score: 2 * row.binCount + row.votedLoveCount + row.votedPassCount + row.loveCount - row.passCount,
      ...(row.avatarPath ? { avatarPath: row.avatarPath } : {}),
    }));
}
