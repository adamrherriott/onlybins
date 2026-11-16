export const binboardPeriods = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'all', label: 'All time' },
] as const;
export type BinboardPeriod = (typeof binboardPeriods)[number]['value'];
export function parseBinboardPeriod(value: unknown): BinboardPeriod {
  return binboardPeriods.find(p => p.value === value)?.value ?? 'weekly';
}