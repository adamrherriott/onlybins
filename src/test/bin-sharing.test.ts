import { describe, expect, it } from "vitest";
import {
  publicBinUrl,
  publicBinPhotoUrl,
  isShareableBin,
  containRect,
  wrapText,
} from "@/lib/bin-sharing";

describe("approved bin sharing", () => {
  it("uses the published specific-bin URL without preview tokens", () => {
    expect(publicBinUrl("abc")).toBe("https://onlybins.app/bin/abc");
    expect(publicBinPhotoUrl("abc")).toBe("https://onlybins.app/api/public/bin-photo/abc");
  });
  it("only shares approved bins", () => {
    expect(isShareableBin({ moderation_status: "approved" })).toBe(true);
    for (const moderation_status of ["pending", "rejected", "hidden"])
      expect(isShareableBin({ moderation_status })).toBe(false);
    expect(isShareableBin(null)).toBe(false);
  });
  it("preserves landscape and portrait photo proportions without cropping", () => {
    expect(containRect(1600, 800, 1000, 640)).toEqual({ width: 1000, height: 500, x: 0, y: 70 });
    expect(containRect(800, 1600, 1000, 640)).toEqual({ width: 320, height: 640, x: 340, y: 0 });
  });
  it("wraps long titles including a single long word within the available width", () => {
    const text = "A beautiful bin " + "a".repeat(80);
    const lines = wrapText(text, 16, (t) => t.length);
    expect(lines.every((l) => l.length <= 16)).toBe(true);
    expect(lines.join("").replaceAll(" ", "")).toBe(text.replaceAll(" ", ""));
  });
});
