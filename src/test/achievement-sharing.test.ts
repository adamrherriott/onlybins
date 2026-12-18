import { describe, expect, it } from "vitest";
import { achievementCaption } from "@/lib/achievement-captions";
import { achievementDate } from "@/lib/achievement-card";

const slugs = [
  "passport-first",
  "passport-ten",
  "passport-25",
  "passport-50",
  "passport-100",
  "passport-six",
  "passport-antarctica",
  "passport-seven",
  "passport-africa",
  "passport-asia",
  "passport-europe",
  "passport-north-america",
  "passport-south-america",
  "passport-oceania",
  "passport-world",
  "first-swipe",
  "first-base",
  "cherry",
  "bin-there",
  "around-the-block",
  "fifty-shades",
  "bin-daddy",
  "fussy-flirt",
  "its-bin",
  "taking-out",
  "serial-dater",
  "right-said-fred",
  "bin-busy",
  "want-me",
  "absolute",
  "wheelie-catch",
  "playing-field",
  "borders",
  "distance",
  "triangle",
  "battle-bins",
  "first-fight",
  "unbinnable",
  "binest",
  "royalty",
  "wheelie-into-you",
  "mixed-feelings",
  "date-first",
  "date-serial",
  "date-block",
  "date-twenty",
  "date-streak",
  "date-flirt",
  "date-rubbish",
  "date-magnet",
  "date-eligible",
  "date-first-sight",
  "date-ghost",
  "date-last-minute",
  "date-no-ghosts",
  "date-speed-demon",
];

describe("achievement sharing", () => {
  it("has a unique caption for every defined achievement", () => {
    const captions = slugs.map((slug) => achievementCaption({ slug, name: "Test badge" }));
    expect(new Set(captions).size).toBe(slugs.length);
    for (const caption of captions) {
      expect(caption).toContain("https://onlybins.app");
      expect(caption).toContain("Test badge");
      expect(caption).not.toContain("Another reason to fall head over wheels");
    }
  });
  it("distinguishes Discover and Speed Dating badges with identical titles", () => {
    expect(achievementCaption({ slug: "serial-dater", name: "Serial Dater" })).not.toBe(
      achievementCaption({ slug: "date-serial", name: "Serial Dater" }),
    );
  });
  it("provides a personalised fallback for future badges", () => {
    expect(achievementCaption({ slug: "new-badge", name: "Wheelie Wonderful" })).toContain(
      "Wheelie Wonderful",
    );
  });
  it("uses honest labels for historical awards and UK dates", () => {
    expect(achievementDate({ earned: "2026-12-15T12:00:00Z", historical: false })).toBe(
      "Unlocked 15 December 2026",
    );
    expect(achievementDate({ earned: "2026-12-15T12:00:00Z", historical: true })).toBe(
      "Award recorded 15 December 2026",
    );
    expect(achievementDate({ earned: null, historical: false })).toBe("");
  });
});
