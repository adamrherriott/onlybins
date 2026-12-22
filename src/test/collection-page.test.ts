import { describe, expect, it, vi } from "vitest";
import { readCollectionPage } from "@/lib/collection-page.server";

function database() {
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    limit: vi.fn(),
    range: vi.fn(),
  };
  const client = { from: () => query } as unknown as Parameters<typeof readCollectionPage>[0];
  return { client, query };
}

const row = (n: number, city = "London") => ({
  id: String(n).padStart(5, "0"),
  title: "Who wheeled it?",
  city,
  country: n % 2 ? "UK" : "United Kingdom",
  category: "recycling",
});

describe("collection pages", () => {
  it("fetches only requested approved cards and count for a type", async () => {
    const { client, query } = database();
    const second = { kind: "types" as const, slug: "recycling", page: 2 };
    query.range.mockResolvedValueOnce({ data: [row(24)], count: 25 });
    const result = await readCollectionPage(client, second);
    expect(result).toMatchObject({ total: 25, bins: [row(24)], indexable: true });
    expect(query.select).toHaveBeenCalledWith("id, title, city, country, category", {
      count: "exact",
    });
    expect(query.eq.mock.calls).toEqual([
      ["moderation_status", "approved"],
      ["category", "recycling"],
    ]);
    expect(query.range).toHaveBeenCalledWith(24, 47);
    expect(query.limit).not.toHaveBeenCalled();
    query.range.mockResolvedValueOnce({ error: { code: "PGRST103" } });
    expect(await readCollectionPage(client, second)).toBeNull();
    expect(await readCollectionPage(client, { ...second, slug: "unknown" })).toBeNull();
    expect(query.range).toHaveBeenCalledTimes(2);
  });

  it("uses a stable cursor and recounts city overlap after a withdrawal past 1,000", async () => {
    const { client, query } = database();
    const london = { kind: "cities" as const, slug: "gb-london", page: 42 };
    const block = Array.from({ length: 1000 }, (_, i) => row(i));
    for (const extra of [true, false]) {
      query.limit.mockResolvedValueOnce({ data: block }).mockResolvedValueOnce({
        data: extra ? [row(1000), row(1001, "Bath")] : [row(1000)],
      });
      const result = await readCollectionPage(client, london);
      expect(query.gt).toHaveBeenCalledWith("id", "00999");
      expect(result?.indexable).toBe(extra);
      expect(result?.total).toBe(1001);
      expect(result?.bins).toHaveLength(17);
      expect(result?.bins.at(-1)).toEqual(row(1000));
    }
    expect(query.eq.mock.calls).toEqual(Array(4).fill(["moderation_status", "approved"]));
    query.limit.mockResolvedValueOnce({ data: [] });
    expect(await readCollectionPage(client, london)).toBeNull();
    query.limit.mockResolvedValueOnce({ data: block }).mockResolvedValueOnce({ error: {} });
    await expect(readCollectionPage(client, london)).rejects.toThrow(/load/);
  });
});
