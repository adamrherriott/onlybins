import { describe, expect, it } from "vitest";
import { validatePhoto, validateUsername, validateBin } from "@/lib/bins";
describe("OnlyBins rules", () => {
  it("accepts 3–30 character usernames", () => {
    expect(validateUsername("bin")).toBeNull();
    expect(validateUsername("a".repeat(30))).toBeNull();
  });
  it("rejects short, long or symbol usernames", () => {
    expect(validateUsername("ab")).not.toBeNull();
    expect(validateUsername("a".repeat(31))).not.toBeNull();
    expect(validateUsername("bin-man")).not.toBeNull();
  });
  it("accepts photos at 10 MB and rejects above", () => {
    expect(validatePhoto({ type: "image/jpeg", size: 10485760 })).toBeNull();
    expect(validatePhoto({ type: "image/jpeg", size: 10485761 })).not.toBeNull();
  });
  it("rejects GIFs", () => {
    expect(validatePhoto({ type: "image/gif", size: 1 })).not.toBeNull();
  });
  it("rejects captions over 300 characters", () => {
    expect(
      validateBin({
        title: "a",
        city: "b",
        country: "c",
        category: "recycling",
        caption: "x".repeat(301),
      }),
    ).not.toBeNull();
  });
});
