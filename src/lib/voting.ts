export type VoteDecision = "love" | "pass";

export type SwipeSample = { x: number; y: number; time: number };

// Measure the last part of a gesture, not its overall average: if someone
// pauses before releasing, the card should no longer have fling momentum.
export const SWIPE_VELOCITY_WINDOW_MS = 100;

export function swipeReleaseVelocity(samples: readonly SwipeSample[]): number {
  const last = samples.at(-1);
  if (!last) return 0;
  const first = samples.find((sample) => last.time - sample.time <= SWIPE_VELOCITY_WINDOW_MS);
  if (!first) return 0;
  const elapsed = last.time - first.time;
  if (elapsed < 8) return 0;
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  return Math.abs(dx) > Math.abs(dy) * 1.3 ? dx / elapsed : 0;
}

export function swipeDecision(dx: number, dy: number, velocity = 0): VoteDecision | null {
  const distance = Math.abs(dx);
  if (distance <= Math.abs(dy) * 1.3) return null;
  // Preserve the existing deliberate-drag threshold. A shorter flick must
  // travel at least 40 px and still be moving in the release direction.
  const flick = distance >= 40 && velocity * Math.sign(dx) >= 0.75;
  if (distance < 80 && !flick) return null;
  return dx > 0 ? "love" : "pass";
}

// Pixels per millisecond in the exit direction. Keep even very fast flicks
// legible and deliberate slow swipes responsive.
export function swipeExitDuration(forwardVelocity: number): number {
  return Math.round(Math.max(140, 360 - Math.max(0, forwardVelocity) * 130));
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
