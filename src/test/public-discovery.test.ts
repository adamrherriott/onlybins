import { describe, expect, it, vi } from "vitest";
import { publicBinsClient, readPublicDiscovery, readSitemapBins } from "@/lib/public-bins.server";

type Client = ReturnType<typeof publicBinsClient>;

describe("anonymous discovery projection", () => {
  it("filters approved bins and strips account IDs and storage fields from its result", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi
        .fn()
        .mockResolvedValue({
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
      range: vi
        .fn()
        .mockResolvedValueOnce({ data: page, error: null })
        .mockResolvedValueOnce({
          data: [{ id: "1000", updated_at: "2026-12-10T00:00:00Z" }],
          error: null,
        }),
    };
    const result = await readSitemapBins({ from: () => chain } as unknown as Client);
    expect(result).toHaveLength(1001);
    expect(chain.range.mock.calls).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
    expect(chain.eq.mock.calls).toEqual([
      ["moderation_status", "approved"],
      ["moderation_status", "approved"],
    ]);
    expect(chain.select).toHaveBeenCalledWith("id, updated_at");
  });

  it("fails rather than returning a partial sitemap if a later page fails", async () => {
    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: null, error: new Error("database offline") }),
    };
    await expect(readSitemapBins({ from: () => chain } as unknown as Client)).rejects.toThrow(
      "Could not load the sitemap",
    );
  });
});
