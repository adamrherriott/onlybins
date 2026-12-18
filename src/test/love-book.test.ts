import { describe, expect, it } from "vitest";
import { filterLovedBins, type LovedBin } from "@/lib/love-book";

const bins: LovedBin[] = [
  {
    id: "1",
    title: "Zebra",
    city: "London",
    country: "UK",
    category: "recycling",
    lovedAt: "2026-12-01T00:00:00Z",
  },
  {
    id: "2",
    title: "Apple",
    city: "Paris",
    country: "France",
    category: "general_waste",
    lovedAt: "2026-12-02T00:00:00Z",
  },
  {
    id: "3",
    title: "Banana",
    city: "York",
    country: "UK",
    category: "general_waste",
    lovedAt: "2026-12-03T00:00:00Z",
  },
];

describe("Little Black Bin Book", () => {
  it("sorts all historical votes by most recent, oldest or title", () => {
    const options = { country: "", category: "" };
    expect(filterLovedBins(bins, { ...options, sort: "recent" }).map((b) => b.id)).toEqual([
      "3",
      "2",
      "1",
    ]);
    expect(filterLovedBins(bins, { ...options, sort: "oldest" }).map((b) => b.id)).toEqual([
      "1",
      "2",
      "3",
    ]);
    expect(filterLovedBins(bins, { ...options, sort: "alphabetical" }).map((b) => b.id)).toEqual([
      "2",
      "3",
      "1",
    ]);
    expect(bins.map((b) => b.id)).toEqual(["1", "2", "3"]);
  });
  it("combines country and category filters", () => {
    expect(
      filterLovedBins(bins, { country: "UK", category: "general_waste", sort: "recent" }).map(
        (b) => b.id,
      ),
    ).toEqual(["3"]);
  });
  it("handles empty books and filters with no matches", () => {
    expect(filterLovedBins([], { country: "", category: "", sort: "recent" })).toEqual([]);
    expect(filterLovedBins(bins, { country: "Spain", category: "", sort: "recent" })).toEqual([]);
  });
  it("breaks equal sort keys deterministically", () => {
    const tied = [
      { ...bins[0]!, id: "b" },
      { ...bins[0]!, id: "a" },
    ];
    expect(
      filterLovedBins(tied, { country: "", category: "", sort: "recent" }).map((b) => b.id),
    ).toEqual(["a", "b"]);
  });
});
