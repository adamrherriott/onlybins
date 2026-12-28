import { describe, expect, it, vi } from "vitest";
import { publicBinsClient, readPublicDiscovery, readSitemapBins } from "@/lib/public-bins.server";

type Client = ReturnType<typeof publicBinsClient>;

describe("anonymous discovery projection", () => {
  it("filters approved bins and strips account IDs and storage fields from its result", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [
          {
            id: "approved-id",
            owner_id: "private-account-id",
            title: "A good bin",
            city: "London",
            country: "UK",
            category: "recycling",
            image_path: "private-storage-path",
          },
        ],
        error: null,
      }),
    };
    const profiles = {
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({ data: [{ id: "private-account-id", username: "binlover" }] }),
    };
    const client = {
      from: vi.fn((table: string) => (table === "bins" ? chain : profiles)),
    } as unknown as Client;
    const result = await readPublicDiscovery(client);
    expect(chain.eq).toHaveBeenCalledWith("moderation_status", "approved");
    expect(result[0]?.username).toBe("binlover");
    expect(result[0]?.imageUrl).toBe("/api/public/bin-photo/approved-id?size=thumbnail");
    expect(JSON.stringify(result)).not.toMatch(
      /private-account-id|private-storage-path|owner_id|image_path/,
    );
  });

  it("samples across pages of approved bins and caps the guest gallery at 50", async () => {
    const makeBin = (i: number) => ({
      id: String(i).padStart(4, "0"),
      title: `Bin ${i}`,
      owner_id: "owner",
      city: i < 1000 ? "London" : "Bangkok",
      country: i < 1000 ? "UK" : "Thailand",
      category: "recycling",
    });
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      limit: vi
        .fn()
        .mockResolvedValueOnce({ data: Array.from({ length: 1000 }, (_, i) => makeBin(i)) })
        .mockResolvedValueOnce({ data: Array.from({ length: 999 }, (_, i) => makeBin(i + 1000)) }),
    };
    const profiles = {
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockResolvedValue({ data: [] }),
    };
    const client = {
      from: (table: string) => (table === "bins" ? chain : profiles),
    } as unknown as Client;
    const seed = vi
      .spyOn(crypto, "randomUUID")
      .mockReturnValue("00000000-0000-4000-8000-000000000001");
    try {
      const result = await readPublicDiscovery(client);
      expect(chain.gt).toHaveBeenCalledWith("id", "0999");
      expect(result).toHaveLength(50);
      expect(new Set(result.map((bin) => bin.id)).size).toBe(50);
      expect(new Set(result.map((bin) => bin.country))).toEqual(new Set(["UK", "Thailand"]));
    } finally {
      seed.mockRestore();
    }
  });

  it("retains guest order on Back but refreshes approvals and titles", async () => {
    const rows = Array.from({ length: 70 }, (_, i) => ({
      id: String(i),
      title: "Bin " + i,
      owner_id: "owner",
      city: "Bath",
      country: "UK",
      category: "recycling",
    }));
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn(async () => ({ data: rows, error: null })),
      in: vi.fn(async () => ({ data: [] })),
    };
    const client = { from: () => query } as unknown as Client;
    const seed = "5ed0411a-11b9-41fd-ba35-16680ae273cc";
    const load = () => readPublicDiscovery(client, seed);
    const first = await load();
    const ids = first.map((bin) => bin.id);
    expect((await load()).map((bin) => bin.id)).toEqual(ids);
    const withdrawn = ids[15]!;
    const index = rows.findIndex((row) => row.id === withdrawn);
    rows.splice(index, 1);
    rows.find((row) => row.id === ids[0])!.title = "Updated";
    const refreshed = await load();
    expect(refreshed[0]?.title).toBe("Updated");
    expect(refreshed.map((bin) => bin.id)).not.toContain(withdrawn);
    const remaining = ids.filter((id) => id !== withdrawn);
    expect(refreshed.slice(0, 49).map((bin) => bin.id)).toEqual(remaining);
    expect(query.eq.mock.calls).toEqual(Array(3).fill(["moderation_status", "approved"]));
    const another = await readPublicDiscovery(client, "40ae91eb-39bb-4337-965d-8580891b7ea7");
    expect(another.map((bin) => bin.id)).not.toEqual(refreshed.map((bin) => bin.id));
  });

  it("propagates database failures instead of presenting an empty gallery", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: null, error: new Error("database offline") }),
    };
    await expect(readPublicDiscovery({ from: () => chain } as unknown as Client)).rejects.toThrow(
      "Could not load the bins",
    );
  });
});

describe("anonymous sitemap reads", () => {
  it("reads beyond the first Supabase page and checks approval on every request", async () => {
    const page = Array.from({ length: 1000 }, (_, i) => ({
      id: String(i),
      updated_at: "2026-12-09T00:00:00Z",
    }));
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      limit: vi
        .fn()
        .mockResolvedValueOnce({ data: page, error: null })
        .mockResolvedValueOnce({
          data: [{ id: "1000", updated_at: "2026-12-10T00:00:00Z" }],
          error: null,
        }),
    };
    const result = await readSitemapBins({ from: () => chain } as unknown as Client);
    expect(result).toHaveLength(1001);
    expect(chain.limit.mock.calls).toEqual([[1000], [1000]]);
    expect(chain.gt).toHaveBeenCalledWith("id", "999");
    expect(chain.eq.mock.calls).toEqual([
      ["moderation_status", "approved"],
      ["moderation_status", "approved"],
    ]);
    expect(chain.select).toHaveBeenCalledWith("id, updated_at, city, country, category");
  });

  it("fails rather than returning a partial sitemap if a later page fails", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      gt: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: null, error: new Error("database offline") }),
    };
    await expect(readSitemapBins({ from: () => chain } as unknown as Client)).rejects.toThrow(
      "Could not load the sitemap",
    );
  });
});
