export type LovedBin = {
  id: string;
  title: string;
  city: string;
  country: string;
  category: string;
  lovedAt: string;
};

export type LoveBookSort = "recent" | "oldest" | "alphabetical";

export function filterLovedBins(
  bins: readonly LovedBin[],
  { country, category, sort }: { country: string; category: string; sort: LoveBookSort },
): LovedBin[] {
  return bins
    .filter(
      (bin) => (!country || bin.country === country) && (!category || bin.category === category),
    )
    .sort((a, b) => {
      const difference =
        sort === "alphabetical"
          ? a.title.localeCompare(b.title, "en-GB", { sensitivity: "base" })
          : sort === "oldest"
            ? Date.parse(a.lovedAt) - Date.parse(b.lovedAt)
            : Date.parse(b.lovedAt) - Date.parse(a.lovedAt);
      return difference || a.id.localeCompare(b.id);
    });
}
