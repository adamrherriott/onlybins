import { describe, expect, it } from "vitest";
import {
  analyseBinType,
  binTypeCaption,
  type BinTypeEvidence,
  type CategoryEvidence,
} from "@/lib/bin-type";

const row = (
  category: string,
  loves: number,
  passes: number,
  dateWins = 0,
  dateLosses = 0,
): CategoryEvidence => ({ category, loves, passes, dateWins, dateLosses });
const evidence = (
  discoverTotal: number,
  categories: CategoryEvidence[],
  dateTotal = 0,
  discoverPasses = categories.reduce((sum, r) => sum + r.passes, 0),
): BinTypeEvidence => ({ discoverTotal, discoverPasses, categories, dateTotal });

describe("My Bin Type", () => {
  it("requires twenty Discover votes even with many speed dates", () => {
    const result = analyseBinType(evidence(19, [row("recycling", 10, 0, 50)], 50));
    expect(result.unlocked).toBe(false);
    expect(result.remaining).toBe(1);
    expect(analyseBinType(evidence(20, [])).unlocked).toBe(true);
  });
  it("uses half-weighted cross-category dating choices", () => {
    const result = analyseBinType(evidence(20, [row("recycling", 4, 2, 4, 2)], 6));
    const score = result.scores.find((s) => s.key === "recycling")!;
    expect(score.sample).toBe(9);
    expect(score.score).toBeCloseTo(6 / 9);
    expect(result.key).toBe("recycling");
  });
  it("does not crown a favourite from tiny samples or weak preferences", () => {
    expect(
      analyseBinType(evidence(20, [row("food_waste", 1, 0), row("recycling", 4, 15)])).key,
    ).toBe("exploring");
    expect(analyseBinType(evidence(20, [row("bin_truck", 5, 5)])).key).toBe("exploring");
  });
  it("identifies Fussy Flirt at 80% Discover passes, not before unlocking", () => {
    expect(analyseBinType(evidence(19, [], 0, 19)).key).toBe("exploring");
    expect(analyseBinType(evidence(20, [], 0, 15)).key).toBe("exploring");
    expect(analyseBinType(evidence(20, [], 0, 16)).key).toBe("fussy");
    expect(analyseBinType(evidence(20, [row("recycling", 4, 16, 100, 0)], 100)).key).toBe("fussy");
  });
  it("ignores dating losses for the fussy threshold and can change type", () => {
    expect(analyseBinType(evidence(20, [row("food_waste", 10, 10, 0, 200)], 200)).key).not.toBe(
      "fussy",
    );
    expect(analyseBinType(evidence(21, [], 0, 16)).key).not.toBe("fussy");
  });
  it("can change a favourite when new preferences emerge", () => {
    expect(
      analyseBinType(evidence(20, [row("food_waste", 6, 0), row("recycling", 7, 3)])).key,
    ).toBe("food_waste");
    expect(
      analyseBinType(evidence(24, [row("food_waste", 6, 4), row("recycling", 7, 3)])).key,
    ).toBe("recycling");
  });
  it("recognises several strongly and similarly loved categories", () => {
    expect(
      analyseBinType(
        evidence(21, [row("food_waste", 7, 0), row("recycling", 7, 0), row("bin_truck", 7, 0)]),
      ).key,
    ).toBe("mixed");
  });
  it("ignores unknown categories and distinguishes unrated categories", () => {
    const result = analyseBinType(evidence(20, [row("unknown", 20, 0)]));
    expect(result.key).toBe("exploring");
    expect(result.scores).toHaveLength(9);
    expect(result.scores.every((s) => s.score === null)).toBe(true);
  });
  it("gives each shareable personality its own caption and app link", () => {
    const a = binTypeCaption("recycling"),
      b = binTypeCaption("food_waste");
    expect(a).not.toBe(b);
    expect(a).toContain("The Recycling Romantic");
    expect(a).toContain("https://onlybins.app");
  });
});
