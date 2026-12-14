import { describe, expect, it, vi, afterEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { outcome, remaining, type Battle } from "@/lib/engagement";
import { deliverPush } from "@/lib/push-delivery";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@block65/webcrypto-web-push", () => ({
  buildPushPayload: vi.fn(async () => ({ method: "POST" })),
}));
const contest = (votes: (number | null)[]): Battle => ({
  id: "a",
  start: "",
  end: "",
  cadence: "weekly",
  cancelled: false,
  choice: null,
  sides: votes.map((v, i) => ({
    title: "Bin " + i,
    id: null,
    city: null,
    country: null,
    votes: v,
  })),
});
describe("battle results", () => {
  it("distinguishes secret results, empty votes and joint champions", () => {
    expect(outcome(contest([null, null]))).toBe("Voting open");
    expect(outcome(contest([0, 0]))).toContain("no winner");
    expect(outcome(contest([3, 3]))).toContain("joint champions");
    expect(outcome(contest([3, 4]))).toBe("Bin 1 wins");
  });
  it("closes at the exclusive end", () => {
    expect(remaining("2027-03-28T23:00:00Z", Date.parse("2027-03-28T23:00:00Z"))).toBe(
      "Voting closed",
    );
  });
});
describe("push handoff", () => {
  afterEach(() => vi.unstubAllGlobals());
  const vapid = {
    publicKey: "public",
    privateKey: "test-only",
    subject: "mailto:test@example.invalid",
  };
  function fixture(endpoint: string | null) {
    const eq = vi.fn(async () => ({ error: null }));
    const db = {
      rpc: vi.fn(() => ({
        maybeSingle: async () => ({
          data: endpoint && { endpoint, p256dh: "key", auth: "auth" },
          error: null,
        }),
      })),
      from: () => ({ delete: () => ({ eq }) }),
    };
    return { db: db as unknown as SupabaseClient, eq };
  }
  it.each([
    [201, "accepted"],
    [410, "expired"],
    [404, "expired"],
    [503, "failed"],
  ] as const)("records provider HTTP %i", async (status, state) => {
    const { db, eq } = fixture("https://fcm.googleapis.com/test-only");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status })),
    );
    expect(await deliverPush(db, "device", "{}", vapid, false, "campaign")).toBe(state);
    expect(eq).toHaveBeenCalledTimes(state === "expired" ? 1 : 0);
  });
  it("skips withdrawn consent before contacting a provider", async () => {
    const { db } = fixture(null);
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect(await deliverPush(db, "device", "{}", vapid, false, "campaign")).toBe("skipped");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("marks an ambiguous network outcome without re-sending", async () => {
    const { db } = fixture("https://web.push.apple.com/test-only");
    const fetcher = vi.fn().mockRejectedValue(new Error("timeout"));
    vi.stubGlobal("fetch", fetcher);
    expect(await deliverPush(db, "device", "{}", vapid, false, "campaign")).toBe("uncertain");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
