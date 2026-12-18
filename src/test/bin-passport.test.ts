import { describe, expect, it } from "vitest";
import {
  passportSummary,
  passportTitle,
  flag,
  passportDate,
  type Passport,
  type PassportStamp,
} from "@/lib/bin-passport";

const gb = { code: "GB", name: "United Kingdom", region: "europe", required: true };
const fr = { code: "FR", name: "France", region: "europe", required: true };
const aq = { code: "AQ", name: "Antarctica", region: "antarctica", required: false };
const hk = { code: "HK", name: "Hong Kong", region: "asia", required: false };
const stamp = (c: typeof gb): PassportStamp => ({
  ...c,
  total: 1,
  cities: 1,
  first_approved: "2026-12-14T12:00:00Z",
  first_submitted: "2026-12-13T12:00:00Z",
  complete_dates: true,
});
const passport = (stamps: PassportStamp[]): Passport => ({
  username: "tester",
  totalBins: stamps.length,
  unrecognised: 0,
  catalogue: [gb, fr, aq, hk],
  stamps,
  bins: [],
});
describe("Bin Passport", () => {
  it("counts only checklist countries towards world completion", () => {
    const p = passportSummary(passport([stamp(gb), stamp(aq), stamp(hk)]));
    expect(p.countries).toBe(1);
    expect(p.total).toBe(2);
    expect(p.continents).toBe(2);
    expect(p.antarctica).toBe(true);
  });
  it("lists missing countries and recognises complete regions", () => {
    const partial = passportSummary(passport([stamp(gb)]));
    expect(partial.progress.find((r) => r.key === "europe")?.missing).toEqual([fr]);
    expect(
      passportSummary(passport([stamp(gb), stamp(fr)])).progress.find((r) => r.key === "europe")
        ?.count,
    ).toBe(2);
  });
  it("uses truthful date labels when historical approvals are unavailable", () => {
    expect(passportDate(stamp(gb))).toBe("First approved 14 Dec 2026");
    expect(passportDate({ ...stamp(gb), complete_dates: false, first_approved: null })).toBe(
      "Earliest submission 13 Dec 2026",
    );
  });
  it("updates passport titles at each threshold", () => {
    expect([0, 1, 2, 3, 5, 10, 20].map(passportTitle)).toEqual([
      "Passport Virgin",
      "Domestic Dater",
      "International Flirt",
      "Cross-Border Casanova",
      "Global Binfluencer",
      "Around the World in 80 Bins",
      "International Bin of Mystery",
    ]);
    expect(flag("GB")).toBe("🇬🇧");
  });
});
