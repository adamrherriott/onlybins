export const binboardPeriods = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
  { value: "all", label: "All time" },
] as const;
export type BinboardPeriod = (typeof binboardPeriods)[number]["value"];
export function parseBinboardPeriod(value: unknown): BinboardPeriod {
  return binboardPeriods.find((p) => p.value === value)?.value ?? "weekly";
}

export type BinboardSearch = {
  period: BinboardPeriod;
  board?: "botw" | "discover" | "dating" | undefined;
  view?: "past" | undefined;
};

// A bare Binboard link opens the headline weekly competition. Keep old
// period-only links (including saved Discover links) pointing to Discover.
export function parseBinboardSearch(search: Record<string, unknown>): BinboardSearch {
  const selected = search["board"];
  const board =
    selected === "botw" || selected === "discover" || selected === "dating"
      ? selected
      : binboardPeriods.some((p) => p.value === search["period"])
        ? "discover"
        : "botw";
  return {
    period: parseBinboardPeriod(search["period"]),
    board,
    ...(board === "botw" && search["view"] === "past" ? { view: "past" as const } : {}),
  };
}
