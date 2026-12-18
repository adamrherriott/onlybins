import { describe, expect, it } from "vitest";
import { geoDistance } from "d3-geo";
import { passportGlobeViews } from "@/lib/passport-globe";
import type { Place, Point } from "@/lib/map-places";

const place = (coordinates: Point): Place => ({
  key: coordinates.join(","),
  name: "Test",
  country: "Test",
  coordinates,
  bins: [],
});
describe("Passport sharing globe", () => {
  it("centres a single location on a full globe", () => {
    const views = passportGlobeViews([place([77, 28])]);
    expect(views).toHaveLength(1);
    expect(geoDistance(views[0]!.centre, [77, 28])).toBeLessThan(1e-6);
    expect(views[0]!.zoom).toBe(1);
  });
  it("shows both hemispheres when locations cannot fit in one view", () => {
    const places = [
      place([0, 0]),
      place([120, 0]),
      place([-120, 0]),
      place([0, 80]),
      place([0, -80]),
    ];
    const views = passportGlobeViews(places);
    expect(views).toHaveLength(2);
    for (const p of places)
      expect(views.some((v) => geoDistance(v.centre, p.coordinates) <= Math.PI / 2 + 1e-10)).toBe(
        true,
      );
  });
  it("handles an empty map without inventing pins", () =>
    expect(passportGlobeViews([])).toHaveLength(1));
});
