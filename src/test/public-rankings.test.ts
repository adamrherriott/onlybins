import { afterEach, describe, expect, it, vi } from "vitest";
import { publicRankings } from "@/lib/public-rankings.server";

const admin = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: admin }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("public rankings", () => {
  it("uses the aggregate and projects approved results without private fields", async () => {
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "false");
    admin.rpc.mockResolvedValue({
      data: [
        {
          bin_id: "bin1",
          rank: "1",
          title: "The one",
          city: "London",
          country: "UK",
          love_count: "17",
          image_path: "private/image.webp",
        },
      ],
    });
    expect(await publicRankings().binboard("monthly")).toStrictEqual([
      {
        id: "bin1",
        rank: 1,
        title: "The one",
        city: "London",
        country: "UK",
        loveCount: 17,
        imageUrl: "/api/public/bin-photo/bin1?size=thumbnail",
      },
    ]);
    expect(admin.rpc).toHaveBeenCalledWith("binboard_loves", { _period: "monthly" });
    expect(admin.from).not.toHaveBeenCalled();
  });

  it("requests just the Love count for one bin using a HEAD query", async () => {
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "false");
    const votes = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      count: 7,
    };
    admin.from.mockReturnValue(votes);
    expect(await publicRankings().loveCount("bin1")).toBe(7);
    expect(admin.from).toHaveBeenCalledWith("votes");
    expect(votes.select).toHaveBeenCalledWith("bin_id", { count: "exact", head: true });
    expect(votes.eq.mock.calls).toEqual([
      ["bin_id", "bin1"],
      ["decision", "love"],
    ]);
  });

  it("aggregates only activity on approved bins without revealing account or vote IDs", async () => {
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "false");
    const data = {
      bins: [{ id: "approved", owner_id: "owner", created_at: "2026-01-01T00:00:00Z" }],
      votes: [
        { id: "v1", voter_id: "voter", bin_id: "approved", decision: "love" },
        { id: "v2", voter_id: "voter", bin_id: "hidden", decision: "love" },
      ],
      profiles: [
        { id: "owner", username: "BinMaster" },
        { id: "voter", username: "Fan" },
      ],
    };
    const eq = vi.fn().mockReturnThis();
    admin.from.mockImplementation((table: keyof typeof data) => ({
      select: vi.fn().mockReturnThis(),
      eq,
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      gt: () => ({ data: [] }),
      data: data[table],
    }));
    const rows = await publicRankings().binfluencers("all", "lover");
    expect(eq).toHaveBeenCalledWith("moderation_status", "approved");
    expect(rows.map(({ username, score }) => [username, score])).toEqual([
      ["BinMaster", 3],
      ["Fan", 1],
    ]);
    expect(JSON.stringify(rows)).not.toMatch(/"id"|owner_id|voter_id|bin_id|hidden/);
  });

  it("never treats an unavailable aggregate as an empty board", async () => {
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "false");
    admin.rpc.mockResolvedValue({ error: new Error("unavailable") });
    await expect(publicRankings().binboard("weekly")).rejects.toThrow(
      "Could not load the Binboard",
    );
  });
});

describe("isolated ranking requests", () => {
  const url = "https://kblmoatoltkyqwkbhryp.supabase.co";
  function preview(host: string) {
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "true");
    vi.stubEnv("SUPABASE_URL", host);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", undefined);
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    return fetch;
  }

  it("sends only the public query to OnlyBins Testing and accepts a zero total", async () => {
    const fetch = preview(url);
    fetch
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json(0));
    const board = publicRankings();
    expect(await board.binboard("all")).toEqual([]);
    expect(await board.binfluencers("weekly", "lover")).toEqual([]);
    expect(await board.loveCount("bin1")).toBe(0);
    const bodies = fetch.mock.calls.map(([endpoint, options]) => {
      expect(String(endpoint)).toBe(url + "/functions/v1/preview-public-rankings");
      expect(options.headers.get("authorization")).toBeNull();
      return JSON.parse(options.body);
    });
    expect(bodies).toEqual([
      { view: "binboard", period: "all" },
      { view: "binfluencers", period: "weekly", sort: "lover" },
      { view: "loveCount", id: "bin1" },
    ]);
    expect(admin.from).not.toHaveBeenCalled();
    expect(admin.rpc).not.toHaveBeenCalled();
  });

  it("fails closed if the test project is misconfigured", () => {
    const fetch = preview("https://wrong-project.example");
    expect(() => publicRankings()).toThrow("OnlyBins Testing is unavailable.");
    expect(fetch).not.toHaveBeenCalled();
  });
});
