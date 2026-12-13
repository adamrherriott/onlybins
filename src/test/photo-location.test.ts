import { afterEach, describe, expect, it, vi } from "vitest";
import { geoDistance } from "d3-geo";
import { nearbyCountries, photoPin, photoPoint, suggestLocation } from "@/lib/photo-location";
import { publicPin } from "@/lib/map-pins";

// Synthetic JPEG headers with a GPS directory, no image content or user data.
const weybridge =
  "/9j/4QCIRXhpZgAASUkqAAgAAAABACWIBAABAAAAGgAAAAAAAAAEAAEAAgACAAAATgAAAAIABQADAAAAUAAAAAMAAgACAAAAVwAAAAQABQADAAAAaAAAAAAAAAAzAAAAAQAAABYAAAABAAAAUN8MAKCGAQAAAAAAAQAAABsAAAABAAAAACAcAKCGAQD/2Q==";
const sydney =
  "/9j/4QCIRXhpZgAASUkqAAgAAAABACWIBAABAAAAGgAAAAAAAAAEAAEAAgACAAAAUwAAAAIABQADAAAAUAAAAAMAAgACAAAARQAAAAQABQADAAAAaAAAAAAAAAAhAAAAAQAAADQAAAABAAAAALgLAKCGAQCXAAAAAQAAAAwAAAABAAAAIBYzAKCGAQD/2Q==";
function bytes(encoded: string) {
  return Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)).buffer;
}
function file(encoded: string) {
  return { arrayBuffer: async () => bytes(encoded) } as File;
}
afterEach(() => vi.unstubAllGlobals());

describe("photo suggestions", () => {
  it("rounds signed EXIF coordinates on the device in either hemisphere", async () => {
    expect(await photoPoint(bytes(weybridge))).toEqual([-0.4554, 51.369]);
    expect(await photoPoint(bytes(sydney))).toEqual([151.209, -33.8694]);
  });
  it("places repeat uploads in the same cell within 100 m, including cell corners, high latitudes and the date line", () => {
    for (const lon of [-180, -179.999999, -36, 0, 0.001199, 0.0012, 101.299912, 179.999999, 180]) {
      for (const lat of [-85.05112, -63.77223, 0, 0.0012, 0.0011999, 51.12984, 85.05112]) {
        const raw: [number, number] = [lon, lat];
        const rounded = photoPin(publicPin.parse(raw));
        expect(geoDistance(raw, rounded) * 6371000).toBeLessThan(100);
        expect(photoPin(rounded)).toEqual(rounded);
      }
    }
  });
  it("ignores missing, truncated, placeholder or invalid GPS without requesting place data", async () => {
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    for (const data of [
      "/9j/2Q==",
      weybridge.slice(0, 64),
      "/9j/4QCIRXhpZgAASUkqAAgAAAABACWIBAABAAAAGgAAAAAAAAAEAAEAAgACAAAATgAAAAIABQADAAAAUAAAAAMAAgACAAAARQAAAAQABQADAAAAaAAAAAAAAAAAAAAAAQAAAAAAAAABAAAAAAAAAKCGAQAAAAAAAQAAAAAAAAABAAAAAAAAAKCGAQD/2Q==",
      "/9j/4QCIRXhpZgAASUkqAAgAAAABACWIBAABAAAAGgAAAAAAAAAEAAEAAgACAAAAWAAAAAIABQADAAAAUAAAAAMAAgACAAAAVwAAAAQABQADAAAAaAAAAAAAAAAzAAAAAQAAABYAAAABAAAAUN8MAKCGAQAAAAAAAQAAABsAAAABAAAAACAcAKCGAQD/2Q==",
    ]) {
      expect(await suggestLocation(file(data))).toBeNull();
    }
    expect(request).not.toHaveBeenCalled();
  });
  it("matches the nearest town with only static country file requests", async () => {
    const assets: Record<string, unknown> = {
      "/map-places/index.json": { GB: "United Kingdom" },
      "/map-places/country-cells.json": { [70 * 180 + 89]: ["GB"] },
      "/map-places/GB.json": [
        ["London", -0.13, 51.51],
        ["Weybridge", -0.46, 51.37],
      ],
    };
    const request = vi.fn(async (path: string) => ({ ok: true, json: async () => assets[path] }));
    vi.stubGlobal("fetch", request);
    expect(await suggestLocation(file(weybridge))).toEqual({
      city: "Weybridge",
      country: "United Kingdom",
      point: [-0.4554, 51.369],
    });
    expect(request.mock.calls.map(([path]) => path).sort()).toEqual(Object.keys(assets).sort());
    assets["/map-places/GB.json"] = [["Glasgow", -4.25, 55.86]];
    const unnamed = { city: "", country: "", point: [-0.4554, 51.369] };
    expect(await suggestLocation(file(weybridge))).toEqual(unnamed);
    assets["/map-places/index.json"] = { GB: "United Kingdom", XX: "Other" };
    assets["/map-places/country-cells.json"] = { [70 * 180 + 89]: ["GB", "XX"] };
    assets["/map-places/GB.json"] = [["West", -0.46, 51.37]];
    assets["/map-places/XX.json"] = [["East", -0.45, 51.37]];
    expect(await suggestLocation(file(weybridge))).toEqual(unnamed);
    request.mockRejectedValueOnce(new Error("offline"));
    expect(await suggestLocation(file(weybridge))).toEqual(unnamed);
  });
  it("checks both sides of the date line once", () => {
    const cells = { [45 * 180 + 179]: ["FJ"], [45 * 180]: ["FJ", "KI"] };
    expect(nearbyCountries([179.9, 1], cells)).toEqual(["FJ", "KI"]);
    expect(nearbyCountries([-179.9, 1], cells)).toEqual(["FJ", "KI"]);
  });
});
