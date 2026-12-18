/** Percentages already aggregated on the server; do not invent a value on errors. */
export function badgeRarityLabel(percent: unknown): string | undefined {
  if (typeof percent !== "number" || !Number.isFinite(percent) || percent < 0 || percent > 100)
    return;
  if (percent === 0) return "0% of Binfluencers have this badge";
  if (percent < 1) return "Less than 1% of Binfluencers have this badge";
  if (percent > 99.9 && percent < 100) return "Over 99.9% of Binfluencers have this badge";
  return `${percent.toLocaleString("en-GB", { maximumFractionDigits: 1 })}% of Binfluencers have this badge`;
}
