import { describe, it, expect } from "vitest";
import {
  collectionTitle,
  matchesCollection,
  buildCollections,
  collectionIndexable,
  collectionPath,
} from "@/lib/bin-collections";
import { categories } from "@/lib/bins";
import { matchesMapPlace, matchingBinId } from "@/lib/map-places";
import { pageHead } from "@/lib/seo";
const bin = (id: string, country = "UK", city = "London", category = "recycling") => ({
  id,
  title: id,
  country,
  city,
  category,
});
describe("bin collections", () => {
  it("canonicalises historical codes, finds UK aliases and suppresses identical city pages", () => {
    const groups = buildCollections([
      bin("1", "France", "Paris"),
      bin("2", "FR", "Paris"),
      ...Array.from({ length: 6 }, (_, i) => bin("gb" + i)),
    ]);
    expect(groups.find((c) => c.slug === "fr")?.bins.length).toBe(2);
    const uk = groups.find((c) => c.slug === "gb")!;
    for (const q of ["UK", "GB", "England", "Britain"])
      expect(matchesCollection(uk, uk.name, q)).toBe(true);
    expect(collectionIndexable(groups.find((c) => c.slug === "gb-london")!)).toBe(false);
  });
  it("groups country aliases and separates same-named cities across countries", () => {
    const groups = buildCollections([bin("1"), bin("2", "United Kingdom"), bin("3", "Canada")]);
    expect(groups.find((c) => c.kind === "countries" && c.slug === "gb")?.bins.length).toBe(2);
    expect(groups.filter((c) => c.kind === "cities").length).toBe(2);
  });
  it("gives each type a natural heading and each page a stable canonical", () => {
    const headings = categories.map(({ value }) => collectionTitle({ kind: "types", name: value }));
    expect(headings).toEqual([
      "Recycling bins",
      "General waste bins",
      "Food waste bins",
      "Multi-stream bins",
      "Bin stores",
      "Bring banks",
      "Reverse vending machines",
      "Bin trucks",
      "Unusual bins",
    ]);
    const title = collectionTitle({ kind: "countries", name: "United Kingdom" });
    expect(title).toBe("Bins in the United Kingdom");
    const head = pageHead(title, "More", {
      path: "/collections/countries/gb?tracking=ignore",
      page: 2,
      noindex: true,
    });
    expect(head.links).toEqual([
      { rel: "canonical", href: "https://onlybins.app/collections/countries/gb?page=2" },
    ]);
    expect(head.meta).toContainEqual({ name: "robots", content: "noindex, follow" });
  });
  it("uses the same aliases on the globe and in the collection browser", () => {
    const uk = {
      key: "GB:london",
      country: "United Kingdom",
      name: "London",
      bins: [bin("Café crush", "United Kingdom")],
      coordinates: [0, 51] as [number, number],
    };
    for (const q of ["GB", "U.K.", "England", "Cafe crush"])
      expect(matchesMapPlace(uk, q)).toBe(true);
    expect(matchesMapPlace(uk, "Canada")).toBe(false);
    const groups = buildCollections([
      bin("1", "Russia", "Moscow"),
      bin("2", "RU", "Moscow"),
      bin("3", "France", "Orléans"),
      bin("4", "FR", "Orleans"),
    ]);
    for (const slug of ["ru", "ru-moscow", "fr", "fr-orleans"])
      expect(groups.find((g) => g.slug === slug)?.bins).toHaveLength(2);
  });
  it("opens the exact title before partial matches at the same map pin", () => {
    const bins = [
      { ...bin("1"), title: "My café crush" },
      { ...bin("2"), title: "Café crush" },
    ];
    expect(matchingBinId(bins, "cafe crush")).toBe("2");
    expect(matchingBinId(bins, "crush")).toBe("1");
    expect(matchingBinId(bins, "London")).toBeUndefined();
    expect(matchingBinId(bins, "")).toBeUndefined();
  });
  it("re-evaluates overlapping places and all thresholds on approval and withdrawal", () => {
    const paths = (n: number, extra = false) =>
      buildCollections([
        ...Array.from({ length: n }, (_, i) => bin(String(i))),
        ...(extra ? [bin("other", "GB", "Bath")] : []),
      ])
        .filter(collectionIndexable)
        .map(collectionPath)
        .sort();
    expect(paths(0)).toEqual([]);
    expect(paths(2)).toEqual([]);
    expect(paths(3)).toEqual(["/collections/countries/gb"]);
    expect(paths(5)).toEqual(["/collections/countries/gb", "/collections/types/recycling"]);
    expect(paths(5, true)).toContain("/collections/cities/gb-london");
    expect(paths(4, true)).not.toContain("/collections/cities/gb-london");
    expect(paths(4)).not.toContain("/collections/types/recycling");
  });
  it("applies minimum indexing thresholds and stable paths", () => {
    const groups = buildCollections([bin("1"), bin("2"), bin("3")]);
    const country = groups.find((c) => c.kind === "countries")!;
    expect(collectionIndexable(country)).toBe(true);
    expect(collectionPath(country)).toBe("/collections/countries/gb");
    expect(groups.filter((c) => c.kind !== "countries").every((c) => !collectionIndexable(c))).toBe(
      true,
    );
  });
  it("deduplicates bins and retains categories without a recognised location", () => {
    const b = bin("1", "Unknown");
    const groups = buildCollections([b, b]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.bins.length).toBe(1);
  });
});
