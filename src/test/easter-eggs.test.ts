import { describe, expect, it } from "vitest";
import { seasonalEgg } from "@/lib/easter-eggs";

// Local Date constructors make these tests independent of the runner's time zone.
describe("OnlyBins seasonal surprises", () => {
  it("activates only on Valentine's Day and repeats in later years", () => {
    expect(seasonalEgg(new Date(2027, 1, 13, 23, 59))).toBeNull();
    expect(seasonalEgg(new Date(2027, 1, 14, 0, 0))?.message).toContain("Valentine");
    expect(seasonalEgg(new Date(2027, 1, 14, 23, 59))?.message).toContain("Valentine");
    expect(seasonalEgg(new Date(2027, 1, 15, 12))).toBeNull();
    expect(seasonalEgg(new Date(2028, 1, 14, 12))?.message).toContain("Valentine");
  });
  it("activates April Fools and Christmas on their own dates", () => {
    expect(seasonalEgg(new Date(2027, 2, 31, 12))).toBeNull();
    expect(seasonalEgg(new Date(2027, 3, 1, 12))?.message).toContain("April Fools");
    expect(seasonalEgg(new Date(2027, 3, 2, 12))).toBeNull();
    expect(seasonalEgg(new Date(2027, 11, 24, 12))).toBeNull();
    expect(seasonalEgg(new Date(2027, 11, 25, 12))?.message).toContain("Binmas");
    expect(seasonalEgg(new Date(2027, 11, 26, 12))).toBeNull();
  });
  it("only shows the late-night joke from midnight until 4am", () => {
    expect(seasonalEgg(new Date(2027, 5, 1, 0, 0))?.message).toContain("Up late");
    expect(seasonalEgg(new Date(2027, 5, 1, 3, 59))?.message).toContain("Up late");
    expect(seasonalEgg(new Date(2027, 5, 1, 4, 0))).toBeNull();
    expect(seasonalEgg(new Date(2027, 5, 1, 23, 59))).toBeNull();
  });
  it("uses one stable key per local day, with holidays taking priority", () => {
    const morning = seasonalEgg(new Date(2027, 11, 25, 1));
    const evening = seasonalEgg(new Date(2027, 11, 25, 23));
    expect(morning).toEqual(evening);
    expect(morning?.message).toContain("Binmas");
    expect(seasonalEgg(new Date(2027, 11, 26, 1))?.key).not.toBe(morning?.key);
  });
});
