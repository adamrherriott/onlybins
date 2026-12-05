export type VoteDecision = "love" | "pass";

export function swipeDecision(dx: number, dy: number): VoteDecision | null {
  if (Math.abs(dx) < 80 || Math.abs(dx) <= Math.abs(dy) * 1.3) return null;
  return dx > 0 ? "love" : "pass";
}

export function keyDecision(key: string): VoteDecision | null {
  return key === "ArrowRight" ? "love" : key === "ArrowLeft" ? "pass" : null;
}
/** A session seed gives each bin a rank independent of the other eligible bins. */
export async function rankDiscoverBins<T extends { id: string }>(
  bins: T[],
  seed: string,
): Promise<T[]> {
  const encoder = new TextEncoder();
  const ranked = await Promise.all(
    bins.map(async (bin) => {
      const digest = await crypto.subtle.digest("SHA-256", encoder.encode(`${seed}:${bin.id}`));
      return { bin, rank: new DataView(digest).getBigUint64(0) };
    }),
  );
  ranked.sort((a, b) => {
    if (a.rank === b.rank) return a.bin.id.localeCompare(b.bin.id);
    return a.rank < b.rank ? -1 : 1;
  });
  return ranked.map(({ bin }) => bin);
}
