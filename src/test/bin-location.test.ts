import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { locationChange, sameLocation, type LocationChange } from "@/lib/bin-location";
import { saveBinLocation, saveAdminBinLocation } from "@/lib/bin-location.server";
import { precisePinsEnabled } from "@/lib/map-pins";
import { legalRelease } from "@/lib/legal-release";
import { countryView, indexTowns, nearestTown } from "@/lib/location-picker";
import { groupPlaces, resolveCountries, type Town } from "@/lib/map-places";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
const admin = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: admin }));

const input: LocationChange = {
  id: "7a9c935e-0dc6-4483-b9fd-91c2f040b4b7",
  updatedAt: "2026-12-12T09:30:34.123456+00:00",
  city: "Sutton, Greater London",
  country: "United Kingdom",
};
const owner = "uploader";
const current = { city: "Sutton", country: "UK", moderation_status: "approved" };
const pending = { ...input, moderation_status: "pending" };
const agreement = {
  accepted: true,
  enabled: true,
  release_id: legalRelease.id,
  terms_version: legalRelease.termsVersion,
  privacy_version: legalRelease.privacyVersion,
  terms_sha256: legalRelease.termsSha256,
  privacy_sha256: legalRelease.privacySha256,
};

function database(row: typeof current | null = current, result: typeof pending | null = pending) {
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    maybeSingle: vi
      .fn()
      .mockResolvedValueOnce({ data: row })
      .mockResolvedValueOnce({ data: result }),
  };
  const client = {
    from: vi.fn(() => query),
    functions: { invoke: vi.fn() },
    auth: {
      getUser: vi
        .fn()
        .mockResolvedValue({ data: { user: { id: owner, email_confirmed_at: "confirmed" } } }),
    },
    rpc: vi.fn().mockResolvedValue({ data: agreement }),
  };
  const save = (value: LocationChange = input) =>
    saveBinLocation(client as unknown as Parameters<typeof saveBinLocation>[0], owner, value);
  const asAdmin = () =>
    saveAdminBinLocation(
      client as unknown as Parameters<typeof saveAdminBinLocation>[0],
      owner,
      input,
    );
  return { query, client, save, asAdmin };
}

describe("uploader location corrections", () => {
  it("validates optional map pins and treats moving or removing one as a location edit", () => {
    const pin = locationChange.parse({ ...input, pin: [-0.187412, 51.360197] });
    expect(pin.pin).toEqual([-0.18741, 51.3602]);
    expect(sameLocation(pin, { ...input, pin: [-0.18741, 51.3602] })).toBe(true);
    expect(sameLocation(pin, { ...input, pin: null })).toBe(false);
    expect(sameLocation(pin, { ...input, pin: [0, 51] })).toBe(false);
    expect(sameLocation(input, { ...input, pin: null })).toBe(true);
    for (const value of [[-181, 1], [1, 86], [1], [2, 3, 4], [1, null], ["0", 1], {}]) {
      expect(locationChange.safeParse({ ...input, pin: value }).success).toBe(false);
    }
  });
  it("prevents an older form from silently removing a saved pin", async () => {
    const { save, query } = database({
      ...current,
      ...{ pin_latitude: 51.34, pin_longitude: -0.1 },
    });
    await expect(save()).rejects.toThrow(/changed/);
    expect(query.update).not.toHaveBeenCalled();
  });
  it("requires the row version, ID and two trimmed place fields", () => {
    expect(locationChange.parse({ ...input, city: "  " + input.city })).toEqual(input);
    for (const extra of [
      { owner_id: "another" },
      { moderation_status: "approved" },
      { coordinates: [1, 2] },
      { id: "bad" },
      { updatedAt: "bad" },
      { city: " " },
      { city: "a".repeat(81) },
      { city: "12.123, 12.456" },
      { country: "A\nB" },
    ]) {
      expect(locationChange.safeParse({ ...input, ...extra }).success).toBe(false);
    }
  });
  it.each(["approved", "pending"])(
    "keeps the original %s bin and updates only its location",
    async (moderation_status) => {
      const { save, query, client } = database({ ...current, moderation_status });
      await expect(save()).resolves.toEqual(pending);
      expect(client.from.mock.calls).toEqual([["bins"], ["bins"]]);
      expect(query.update.mock.calls).toEqual([
        [
          {
            city: input.city,
            country: input.country,
            ...(precisePinsEnabled ? { pin_latitude: null, pin_longitude: null } : {}),
          },
        ],
      ]);
      const ownerChecks = [
        ["id", input.id],
        ["owner_id", owner],
        ["updated_at", input.updatedAt],
      ];
      expect(query.eq.mock.calls).toEqual([
        ...ownerChecks,
        ...ownerChecks,
        ["moderation_status", moderation_status],
      ]);
    },
  );
  it("avoids moderation churn when nothing has changed", async () => {
    const { query, save } = database();
    await expect(save({ ...input, city: "Sutton", country: "UK" })).rejects.toThrow(
      /already saved/,
    );
    expect(query.update).not.toHaveBeenCalled();
  });
  it.each([
    null,
    { ...current, moderation_status: "hidden" },
    { ...current, moderation_status: "rejected" },
  ])("leaves unavailable or moderated bins alone", async (row) => {
    const { query, save } = database(row);
    await expect(save()).rejects.toThrow(/changed/);
    expect(query.update).not.toHaveBeenCalled();
  });
  it("reports a conflict if a bin changed during the save", async () => {
    await expect(database(current, null).save()).rejects.toThrow(/changed/);
  });
  it("requires a matching verified uploader with the current agreement", async () => {
    const { save, client } = database();
    for (const user of [null, { id: owner }, { id: "other", email_confirmed_at: "yes" }]) {
      client.auth.getUser.mockResolvedValueOnce({ data: { user } });
      await expect(save()).rejects.toThrow(/verified/);
    }
    for (const status of [
      { ...agreement, accepted: false },
      { ...agreement, release_id: "old" },
    ]) {
      client.rpc.mockResolvedValueOnce({ data: status });
      await expect(save()).rejects.toThrow(/Terms/);
    }
    expect(client.from).not.toHaveBeenCalled();
  });
});

describe("administrative location corrections", () => {
  beforeEach(() => vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "false"));
  afterEach(() => vi.unstubAllEnvs());
  it("uses the authenticated test function only in an isolated preview with no local admin key", async () => {
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "true");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", undefined);
    try {
      const { client, asAdmin } = database();
      admin.from.mockClear();
      const allow = () =>
        client.rpc.mockResolvedValueOnce({ data: agreement }).mockResolvedValueOnce({ data: true });
      vi.stubEnv("SUPABASE_URL", "https://other.example.invalid");
      allow();
      await expect(asAdmin()).rejects.toThrow(/Testing is unavailable/);
      expect(client.functions.invoke).not.toHaveBeenCalled();
      vi.stubEnv("SUPABASE_URL", "https://kblmoatoltkyqwkbhryp.supabase.co");
      client.rpc.mockResolvedValueOnce({ data: agreement }).mockResolvedValueOnce({ data: false });
      await expect(asAdmin()).rejects.toThrow(/Administrator/);
      expect(client.functions.invoke).not.toHaveBeenCalled();
      allow();
      client.functions.invoke.mockResolvedValueOnce({ data: { saved: true, id: input.id } });
      await expect(asAdmin()).resolves.toEqual({ id: input.id });
      expect(client.functions.invoke).toHaveBeenCalledWith("preview-correct-bin-location", {
        body: input,
      });
      allow();
      client.functions.invoke.mockResolvedValueOnce({ error: { message: "failed" } });
      await expect(asAdmin()).rejects.toThrow(/save this test location/);
      expect(admin.from).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("does not allow the owner request to select admin permissions", () => {
    expect(locationChange.safeParse({ ...input, admin: true }).success).toBe(false);
    expect(locationChange.safeParse({ ...input, role: "admin" }).success).toBe(false);
  });
  it("checks the verified session and admin role again on every save", async () => {
    admin.from.mockClear();
    const { client, asAdmin } = database();
    for (const response of [
      { data: false },
      { data: null },
      { data: true, error: { message: "denied" } },
    ]) {
      client.rpc.mockResolvedValueOnce({ data: agreement }).mockResolvedValueOnce(response);
      await expect(asAdmin()).rejects.toThrow(/Administrator/);
    }
    expect(client.rpc).toHaveBeenLastCalledWith("has_role", { _role: "admin", _user_id: owner });
    expect(admin.from).not.toHaveBeenCalled();
    expect(client.from).not.toHaveBeenCalled();
  });
  it.each(["pending", "approved"])(
    "allows a verified admin to correct another uploader’s %s bin",
    async (moderation_status) => {
      const { client, asAdmin } = database();
      const { query } = database({ ...current, moderation_status });
      client.rpc.mockResolvedValueOnce({ data: agreement }).mockResolvedValueOnce({ data: true });
      admin.from.mockReturnValue(query);
      await expect(asAdmin()).resolves.toEqual(pending);
      expect(client.from).not.toHaveBeenCalled();
      expect(query.update.mock.calls).toEqual([
        [
          {
            city: input.city,
            country: input.country,
            ...(precisePinsEnabled ? { pin_latitude: null, pin_longitude: null } : {}),
          },
        ],
      ]);
      const row = [
        ["id", input.id],
        ["updated_at", input.updatedAt],
      ];
      expect(query.eq.mock.calls).toEqual([
        ...row,
        ...row,
        ["moderation_status", moderation_status],
      ]);
    },
  );
  it.each(["hidden", "rejected"])(
    "does not bring a %s upload back into moderation",
    async (moderation_status) => {
      const { client, asAdmin } = database();
      const { query } = database({ ...current, moderation_status });
      client.rpc.mockResolvedValueOnce({ data: agreement }).mockResolvedValueOnce({ data: true });
      admin.from.mockReturnValue(query);
      await expect(asAdmin()).rejects.toThrow(/changed/);
      expect(query.update).not.toHaveBeenCalled();
    },
  );
  it("reports concurrent changes instead of claiming an admin edit was saved", async () => {
    const { client, asAdmin } = database();
    const { query } = database(current, null);
    client.rpc.mockResolvedValueOnce({ data: agreement }).mockResolvedValueOnce({ data: true });
    admin.from.mockReturnValue(query);
    await expect(asAdmin()).rejects.toThrow(/changed/);
  });
});

describe("approximate pin placement", () => {
  const towns: Town[] = [
    ["Sutton, Greater London", -0.2, 51.35],
    ["Sutton, Cambridgeshire", 0.12, 52.39],
    ["Sutton Bridge", 0.19, 52.77],
  ];
  it("lists qualified suggestions first and never guesses an ambiguous place", () => {
    const picker = indexTowns("GB", towns);
    expect(picker.search("Sutton").slice(0, 2)).toEqual(expect.arrayContaining(towns.slice(0, 2)));
    expect(picker.match("Sutton")).toBeUndefined();
    expect(
      indexTowns("GB", [
        ["Sutton", 0, 52],
        ["Sutton", 0, 51],
      ]).entries,
    ).toEqual([]);
    expect(indexTowns("FR", [["Orléans", 1.9, 47.9]]).match("ORLEANS")?.[0]).toBe("Orléans");
  });
  it("round trips a drop as a named place and rejects remote drops", () => {
    const picker = indexTowns("GB", towns);
    const town = nearestTown(picker.entries, [-0.20007, 51.350003]);
    expect(town).toEqual(towns[0]);
    expect(nearestTown(picker.entries, [1, 48])).toBeUndefined();
    const bin = { ...input, city: town![0], category: "recycling", title: "A bin" };
    const rows = resolveCountries([bin], { GB: "United Kingdom" });
    expect(groupPlaces(rows, { GB: towns })[0]?.coordinates).toEqual([-0.2, 51.35]);
    expect(countryView([]).zoom).toBe(1);
    expect(countryView(towns).zoom).toBeGreaterThan(1);
  });
});
