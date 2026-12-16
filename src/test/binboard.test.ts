import { describe, expect, it } from "vitest";
import { parseBinboardPeriod, parseBinboardSearch } from "@/lib/binboard";

describe("Binboard period selection", () => {
  it("accepts each supported period", () => {
    for (const period of ["weekly", "monthly", "yearly", "all"])
      expect(parseBinboardPeriod(period)).toBe(period);
  });
  it("defaults invalid periods to weekly", () => {
    expect(parseBinboardPeriod("invalid")).toBe("weekly");
    expect(parseBinboardPeriod(undefined)).toBe("weekly");
  });
});

describe("Binboard default board", () => {
  it("opens the current Bin of the Week from the main navigation", () => {
    expect(parseBinboardSearch({})).toEqual({ period: "weekly", board: "botw" });
  });
  it("keeps legacy Discover period links working", () => {
    expect(parseBinboardSearch({ period: "monthly" })).toEqual({
      period: "monthly",
      board: "discover",
    });
  });
  it("honours an explicit Discover or Speed Dating selection", () => {
    expect(parseBinboardSearch({ board: "discover", period: "all" })).toEqual({
      period: "all",
      board: "discover",
    });
    expect(parseBinboardSearch({ board: "dating", period: "yearly" })).toEqual({
      period: "yearly",
      board: "dating",
    });
  });
  it("opens explicitly requested past winners and ignores stale archive view on other boards", () => {
    expect(parseBinboardSearch({ board: "botw", view: "past" })).toEqual({
      period: "weekly",
      board: "botw",
      view: "past",
    });
    expect(parseBinboardSearch({ board: "dating", view: "past" })).toEqual({
      period: "weekly",
      board: "dating",
    });
  });
});
