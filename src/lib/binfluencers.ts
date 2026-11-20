import type { BinboardPeriod } from './binboard';

export const binfluencersSorts = [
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
};
export type BinfluencerRow = Omit<BinfluencerCandidate, 'id'> & { rank: number };

export function parseBinfluencersSort(value: unknown): BinfluencersSort {
  return value === 'bins' ? 'bins' : 'loves';
}

export function binfluencersWindow(period: BinboardPeriod, now = new Date()) {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  if (period === 'weekly') start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  if (period === 'monthly') start.setUTCDate(1);
  if (period === 'yearly') start.setUTCMonth(0, 1);
  return { startAt: period === 'all' ? null : start.toISOString(), asOf: now.toISOString() };
}

export function rankBinfluencers(
  candidates: BinfluencerCandidate[],
  sort: BinfluencersSort,
): BinfluencerRow[] {
  const primary = sort === 'bins' ? 'binCount' : 'loveCount';
  const secondary = sort === 'bins' ? 'loveCount' : 'binCount';
  return candidates
    .filter((row) => row[primary] > 0)
    .sort(
      (a, b) =>
        b[primary] - a[primary] ||
        b[secondary] - a[secondary] ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    )
    .slice(0, 100)
    .map((row, index) => ({
      rank: index + 1,
      username: row.username,
      binCount: row.binCount,
      loveCount: row.loveCount,
      ...(row.avatarPath ? { avatarPath: row.avatarPath } : {}),
    }));
}
