export type BinScores = { loves: number; passes: number; datingWins: number };

/** Reject incomplete or malformed aggregates rather than displaying invented zeroes. */
export function parseBinScores(value: unknown): BinScores | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Partial<BinScores>;
  if (
    ![data.loves, data.passes, data.datingWins].every(
      (n) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0,
    )
  )
    return null;
  return { loves: data.loves!, passes: data.passes!, datingWins: data.datingWins! };
}
