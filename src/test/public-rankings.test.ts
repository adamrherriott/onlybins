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

  it("requests approved-only Binfluencer aggregates and exposes only public ranking fields", async () => {
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "false");
    // The scoring SQL now calculates the totals (including Speed Dating) in the
    // database. The Worker must request public-scope results and project/rank
    // those authoritative totals, not read individual bins, profiles or votes.
    admin.rpc.mockResolvedValue({
      data: [
        {
          id: "private-voter-id",
          username: "Fan",
          avatar: null,
          binCount: 0,
          loveCount: 0,
          passCount: 0,
          votedLoveCount: 1,
          votedPassCount: 0,
          dateCount: 1,
          score: 1.5,
          loverActive: true,
        },
        {
          id: "private-owner-id",
          username: "BinMaster",
          avatar: null,
          binCount: 1,
          loveCount: 1,
          passCount: 0,
          votedLoveCount: 0,
          votedPassCount: 0,
          dateCount: 0,
          score: 5,
          loverActive: true,
        },
        {
          id: "private-self-only-id",
          username: "SelfOnly",
          avatar: null,
          binCount: 0,
          loveCount: 0,
          passCount: 0,
          votedLoveCount: 0,
          votedPassCount: 0,
          dateCount: 1,
          score: 0,
          loverActive: false,
        },
      ],
    });
    const board = publicRankings();
    const rows = await board.binfluencers("all", "lover");
    expect(admin.rpc).toHaveBeenCalledExactlyOnceWith("ob_binfluencer_totals", {
      p_start: null,
      p_end: expect.any(String),
      p_all_votes: false,
      p_all_accounts: false,
    });
    expect(rows).toStrictEqual([
      {
        rank: 1,
        username: "BinMaster",
        binCount: 1,
        loveCount: 1,
        passCount: 0,
        votedLoveCount: 0,
        votedPassCount: 0,
        dateCount: 0,
        score: 5,
      },
      {
        rank: 2,
        username: "Fan",
        binCount: 0,
        loveCount: 0,
        passCount: 0,
        votedLoveCount: 1,
        votedPassCount: 0,
        dateCount: 1,
        score: 1.5,
      },
    ]);
    expect(JSON.stringify(rows)).not.toMatch(/"id"|private-|owner_id|voter_id|bin_id|loverActive/);
    expect(
      (await board.binfluencers("all", "shared")).map(({ username, rank }) => [username, rank]),
    ).toStrictEqual([
      ["Fan", 1],
      ["SelfOnly", 2],
    ]);
    expect(admin.from).not.toHaveBeenCalled();
  });

  it("never publishes a partial Binfluencer board when the service aggregate fails", async () => {
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "false");
    admin.rpc.mockResolvedValue({ data: null, error: new Error("unavailable") });
    await expect(publicRankings().binfluencers("weekly", "lover")).rejects.toThrow(
      "Could not load Binfluencers",
    );
    expect(admin.from).not.toHaveBeenCalled();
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
