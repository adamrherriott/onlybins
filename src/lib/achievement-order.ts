/** Keep the existing order for unearned badges and awards with equal dates. */
export function newestBadgesFirst<T extends { earned: string | null }>(badges: readonly T[]): T[] {
  return [...badges].sort((a, b) => {
    if (!a.earned) return b.earned ? 1 : 0;
    if (!b.earned) return -1;
    return Date.parse(b.earned) - Date.parse(a.earned);
  });
}
