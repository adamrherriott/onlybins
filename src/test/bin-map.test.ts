import { describe, expect, it, vi } from "vitest";
import Feature from "ol/Feature";
import { localStyle } from "@/lib/local-map-style";
import { mapColours } from "@/lib/map-colours";
import { readMapBins, readMapBin, previewClient } from "@/lib/bin-map.server";
import {
  groupPlaces,
  resolveCountries,
  searchMap,
  unmappedBins,
  type MapBin,
  type Place,
  type Point,
} from "@/lib/map-places";
import {
  camera,
  enterGlobe,
  enterLocal,
  frame,
  globeZoomAtLocalScale,
  home,
  maxZoom,
  pan,
  pinsFor,
  project,
  returnToGlobeZoom,
  zoomAt,
} from "@/lib/globe";

const bin = (city: string, country = "UK", id = city): MapBin => ({
  id,
  title: "Test bin",
  city,
  country,
  category: "recycling",
});

describe("public bin map", () => {
  it("includes every page of approved bins and no account or storage data", async () => {
    const page = Array.from({ length: 1000 }, (_, i) => ({
      ...bin("London", "UK", String(i)),
      owner_id: "secret",
      image_path: "private",
    }));
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      limit: vi
        .fn()
        .mockResolvedValueOnce({ data: page })
        .mockResolvedValueOnce({ data: [bin("Bangkok", "Thailand")] }),
    };
    const db = { from: () => chain } as unknown as Parameters<typeof readMapBins>[0];
    const result = await readMapBins(db, true);
    expect(chain.eq.mock.calls).toEqual([
      ["moderation_status", "approved"],
      ["moderation_status", "approved"],
    ]);
    expect(chain.select).toHaveBeenCalledWith(
      "id, title, city, country, category, pin_longitude, pin_latitude",
    );
    expect(chain.gt).toHaveBeenCalledWith("id", "999");
    expect(result).toHaveLength(1001);
    expect(JSON.stringify(result)).not.toMatch(/secret|private/);
    expect(result.at(-1)?.country).toBe("Thailand");
  });
  it("exposes only complete, valid pins and leaves the old public source at town level", async () => {
    const rows = [
      { ...bin("London"), pin_latitude: 51.503, pin_longitude: 0, owner_id: "private" },
      { ...bin("Woking"), pin_latitude: 51.3, pin_longitude: null },
      { ...bin("Weybridge"), pin_latitude: 142, pin_longitude: 1 },
    ];
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: rows }),
    };
    const db = { from: () => query } as unknown as Parameters<typeof readMapBins>[0];
    const active = await readMapBins(db, true);
    expect(active).toEqual([
      { ...bin("London"), pin: [0, 51.503] },
      bin("Woking"),
      bin("Weybridge"),
    ]);
    expect(query.eq).toHaveBeenCalledWith("moderation_status", "approved");
    expect((await readMapBins(db, false)).some((b) => b.pin)).toBe(false);
  });
  it("fetches only the selected approved bin for a profile without paging the full map", async () => {
    const row = { ...bin("London", "UK", "selected"), pin_longitude: 0, pin_latitude: 51.5 };
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [row] }),
    };
    const db = { from: () => query } as unknown as Parameters<typeof readMapBins>[0];
    expect(await readMapBins(db, true, undefined, "selected")).toEqual([
      { ...bin("London", "UK", "selected"), pin: [0, 51.5] },
    ]);
    expect(query.eq.mock.calls).toEqual([
      ["moderation_status", "approved"],
      ["id", "selected"],
    ]);
    expect(query.limit).toHaveBeenCalledExactlyOnceWith(1);
    expect(query.gt).not.toHaveBeenCalled();
    query.limit.mockResolvedValue({ data: [] });
    expect(await readMapBins(db, false, undefined, "hidden")).toEqual([]);
  });

  it("distinguishes an empty map from a failed request", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi
        .fn()
        .mockResolvedValueOnce({ data: [] })
        .mockResolvedValueOnce({ error: new Error("offline") }),
    };
    const client = { from: () => chain } as unknown as Parameters<typeof readMapBins>[0];
    await expect(readMapBins(client)).resolves.toEqual([]);
    await expect(readMapBins(client)).rejects.toThrow("couldn’t load the bin map");
  });
});

describe("approximate locations", () => {
  const countries = { GB: "United Kingdom", TH: "Thailand", ES: "Spain", CA: "Canada" };
  it("combines variants without editing the submitted location or mixing countries", () => {
    const rows = resolveCountries(
      [bin("London", "U.K."), bin(" LONDON ", "England"), bin("London", "Canada")],
      countries,
    );
    const places = groupPlaces(rows, {
      GB: [["London", -0.13, 51.51]],
      CA: [["London", -81.25, 42.98]],
    });
    expect(places).toHaveLength(2);
    expect(places[0]?.country).toBe("United Kingdom");
    expect(places[0]?.bins.map((b) => b.country)).toEqual(["U.K.", "England"]);
    expect(places[1]?.coordinates).toEqual([-81.25, 42.98]);
  });
  it("groups public landmarks at town level and recognises accents", () => {
    const rows = resolveCountries(
      [
        bin("Grand Palace, Bangkok", "Thailand"),
        bin("Bangkok", "TH"),
        bin("Arguineguin", "Gran Canaria"),
      ],
      countries,
    );
    const places = groupPlaces(rows, { TH: [["Bangkok", 100.5, 13.75]], ES: [] });
    expect(places.map((p) => [p.name, p.bins.length])).toEqual([
      ["Bangkok", 2],
      ["Arguineguín", 1],
    ]);
  });
  it("skips ambiguous, unknown and unrecognised locations instead of guessing", () => {
    const rows = resolveCountries(
      [bin("Sutton"), bin("Unknown Location"), bin("London", "Unknown"), bin("London", "../GB")],
      countries,
    );
    expect(
      groupPlaces(rows, {
        GB: [
          ["Sutton", 0.12, 52.39],
          ["Sutton", -0.2, 51.35],
          ["London", -0.13, 51.51],
        ],
      }),
    ).toEqual([]);
  });
  it("finds unmapped titles and towns without adding any geographic markers", () => {
    const names = { GB: "United Kingdom", US: "United States" };
    const bins = [
      { ...bin("Sutton"), title: "Paper Partner" },
      { ...bin("Nashville", "USA"), title: "Country crush" },
      { ...bin("Unknown Location"), title: "My paper partner" },
      { ...bin("Test", "Test"), title: "Unnamed town" },
      { ...bin("London"), title: "City crush" },
    ];
    const places = groupPlaces(resolveCountries(bins, names), {
      GB: [["London", 0, 51.5]],
    });
    const others = unmappedBins(bins, places, names);
    expect(others).toHaveLength(4);
    const query = (value: string) => searchMap(places, value, others);
    expect(query("").rows).toHaveLength(5);
    expect(query("").visible).toEqual(places);
    expect(query("paper partner").single?.bin?.id).toBe("Sutton");
    expect(query("paper partner").visible).toEqual([]);
    expect(query("Sutton").single?.place.coordinates).toBeNull();
    expect(query("UK").unpinned).toBe(2);
    expect(query("USA").single?.place.country).toBe("United States");
    expect(query("unnamed").single?.bin?.id).toBe("Test");
    expect(query("crush").single).toBeUndefined();
    expect(query("crush").visible).toEqual(places);
    expect(query("crush").unpinned).toBe(1);
  });
  it("uses a public photo pin for an unlisted place without assigning it to anyone else", () => {
    const pin: Point = [-0.4554, 51.369];
    const rows = resolveCountries(
      [bin("Small village"), { ...bin("Small village", "UK", "photo"), pin }],
      countries,
    );
    const places = groupPlaces(rows, { GB: [] });
    expect(places).toHaveLength(1);
    expect(places[0]?.coordinates).toEqual(pin);
    expect(places[0]?.bins.map((b) => b.id)).toEqual(["photo"]);
  });
});

describe("orthographic globe", () => {
  const size = { width: 420, height: 440 };
  const place = (name: string, coordinates: Point): Place => ({
    key: name,
    name,
    country: "UK",
    coordinates,
    bins: [bin(name)],
  });
  const london = place("London", [-0.13, 51.51]);
  const ascot = place("Ascot", [-0.67, 51.41]);
  it("keeps the same geographic centre and scale across the two views", () => {
    for (const size of [
      { width: 360, height: 410 },
      { width: 720, height: 590 },
    ]) {
      for (const centre of [
        [-0.13, 51.51],
        [100.5, 13.75],
        [179.9, -16.5],
      ] as Point[]) {
        const globe = camera(...centre, 120);
        const local = enterLocal(globe, size)!;
        expect(local.centre).toEqual(globe.centre);
        expect(enterGlobe(local, size).zoom).toBeCloseTo(120);
        const out = enterGlobe({ centre, zoom: returnToGlobeZoom }, size);
        expect(out.centre).toEqual(globe.centre);
        expect(enterLocal(out, size)).toBeUndefined();
        expect(enterLocal(zoomAt(out, size, 1.1), size)).toBeUndefined();
      }
    }
  });
  it("keeps the coastline at the incoming scale even beyond the return zoom limit", () => {
    const view = camera(-8.5, 33.25, 160);
    const local = enterLocal(view, size)!;
    expect(globeZoomAtLocalScale(local, size)).toBeCloseTo(view.zoom);
    expect(enterGlobe(local, size).zoom).toBeLessThan(view.zoom);
  });
  it("uses the globe's water colour for seas, lakes and rivers at street level", () => {
    for (const layer of ["ocean", "water_polygons", "water_lines"]) {
      const style = localStyle(new Feature({ layer, kind: "river" }), 4);
      const water = Array.isArray(style) ? style[0] : style;
      expect((water?.getFill() ?? water?.getStroke())?.getColor()).toEqual(mapColours.water);
    }
  });
  it("does not switch on the world view or beyond Mercator coverage", () => {
    expect(enterLocal(home, size)).toBeUndefined();
    expect(enterLocal(camera(0, 89, maxZoom), size)).toBeUndefined();
    expect(enterLocal(camera(0, 79, maxZoom), size)).toBeDefined();
  });
  it("hides the far hemisphere and clusters close pins until zoom separates them", () => {
    const far = place("Far", [179.87, -51.51]);
    const places = [london, ascot, far];
    expect(pinsFor(places, home, size).map((pin) => pin.count)).toEqual([2]);
    expect(pinsFor(places, frame([london]), size, london).map((pin) => pin.count)).toEqual([1]);
    expect(pinsFor(places, frame([london, ascot]), size)).toHaveLength(2);
    expect(pinsFor(places, frame([far]), size)[0]?.places).toEqual([far]);
  });
  it("keeps the featured city on its anchor and counts nearby uploads only once", () => {
    const places = [ascot, london, place("Reading", [-0.97, 51.45])];
    const pins = pinsFor(places, home, size, undefined, london);
    expect(pins.map((pin) => pin.count)).toEqual([1, 2]);
    expect(pins[0]?.places).toEqual([london]);
    expect([pins[0]?.x, pins[0]?.y]).toEqual(project(home, size)(london.coordinates));
    expect(pins[1]?.places).toEqual([ascot, places[2]]);
  });
  it("spins across the date line and bounds polar and zoom gestures", () => {
    expect(camera(182, 109, 500)).toEqual({ centre: [-178, 90], zoom: maxZoom });
    expect(zoomAt(home, size, 0.02)).toEqual(home);
    expect(pan(home, 160, 40, 30).centre[0]).toBeLessThan(home.centre[0]);
    expect(frame([place("West", [-179, 0]), place("East", [179, 0])]).centre[0]).toBe(-180);
  });
  it("keeps a pin under a centred pinch and resets to the world view", () => {
    const aim = frame([london]);
    const closer = zoomAt(aim, size, 2, [size.width / 2, size.height / 2]);
    expect(closer.zoom).toBe(aim.zoom * 2);
    expect(project(closer, size)(london.coordinates)?.[0]).toBeCloseTo(size.width / 2);
    expect(frame([], 40)).toEqual(home);
  });
});

describe("read-only public map preview", () => {
  it("does not use the primary app client when preview settings are absent", () => {
    expect(() => previewClient()).toThrow(/unavailable/);
  });
  function mockPreview(data: unknown) {
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi
        .fn()
        .mockResolvedValueOnce({ data })
        .mockResolvedValueOnce({ data: { username: "tester", email: "private" } }),
    };
    const from = vi.fn(() => query);
    const load = () => readMapBin({ from } as unknown as Parameters<typeof readMapBin>[0], "test");
    return { load, from, query };
  }
  it("returns only public bin fields and the public handle", async () => {
    const row = { ...bin("London", "UK", "test"), caption: "Text" };
    const { load, query } = mockPreview({
      ...row,
      owner_id: "private",
      image_path: "private",
      moderation_status: "approved",
    });
    await expect(load()).resolves.toEqual({ ...row, username: "tester" });
    expect(query.eq.mock.calls).toEqual([
      ["id", "test"],
      ["moderation_status", "approved"],
      ["id", "private"],
    ]);
    expect(query.select).toHaveBeenLastCalledWith("username");
  });
  it("rechecks approval before reading an uploader’s public name", async () => {
    const { from, load } = mockPreview(null);
    await expect(load()).resolves.toBeNull();
    expect(from.mock.calls).toEqual([["bins"]]);
  });
});
