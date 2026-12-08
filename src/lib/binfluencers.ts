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
  return binfluencersSorts.find(option => option.value === value)?.value ?? 'lover';
}

export function binfluencersWindow(period: BinboardPeriod, now = new Date()) {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  if (period === 'weekly') start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  if (period === 'monthly') start.setUTCDate(1);
  if (period === 'yearly') start.setUTCMonth(0, 1);
  return { startAt: period === 'all' ? null : start.toISOString(), asOf: now.toISOString() };
}

export function rankBinfluencers(candidates: BinfluencerCandidate[], sort: BinfluencersSort, limit = 100, includeInactive = false): BinfluencerRow[] {
  const value = (row: BinfluencerCandidate) => {
    switch (sort) {
      case 'bins': return row.binCount;
      case 'shared': return row.votedLoveCount + row.votedPassCount;
      case 'lover': return 2 * row.binCount + row.votedLoveCount + row.votedPassCount + row.loveCount - row.passCount;
      default: return row.loveCount;
    }
  };
  const active = (row: BinfluencerCandidate) => sort === 'lover'
    ? row.binCount + row.votedLoveCount + row.votedPassCount + row.loveCount + row.passCount > 0
    : value(row) > 0;
  let rank = 0;
  return candidates.filter(row => includeInactive || active(row))
    .sort((a, b) => Number(active(b)) - Number(active(a)) || value(b) - value(a) || a.username.localeCompare(b.username) || a.id.localeCompare(b.id))
    .slice(0, limit)
    .map((row, index, rows) => {
      if (index === 0 || value(row) !== value(rows[index - 1]!)) rank = index + 1;
      return {
      rank: active(row) ? rank : 0,
      username: row.username,
      binCount: row.binCount,
      loveCount: row.loveCount,
      passCount: row.passCount,
      votedLoveCount: row.votedLoveCount,
      votedPassCount: row.votedPassCount,
      score: 2 * row.binCount + row.votedLoveCount + row.votedPassCount + row.loveCount - row.passCount,
      ...(row.avatarPath ? { avatarPath: row.avatarPath } : {}),
      };
    });
}

export function previousBinfluencerWeek(now = new Date()) {
  const { startAt } = binfluencersWindow('weekly', now);
  return new Date(Date.parse(startAt!) - 1);
}
