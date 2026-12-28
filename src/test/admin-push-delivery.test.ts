import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { deliverPush } from "@/lib/push-delivery";

const build = vi.hoisted(() => vi.fn());
vi.mock("@block65/webcrypto-web-push", () => ({ buildPushPayload: build }));

function db() {
  return {
    rpc: vi.fn(() => ({
      maybeSingle: async () => ({
        data: { endpoint: "https://fcm.googleapis.com/test", auth: "fake", p256dh: "fake" },
        error: null,
      }),
    })),
  } as unknown as SupabaseClient;
}
const vapid = { publicKey: "fake", privateKey: "fake", subject: "mailto:test@example.com" };
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("admin push delivery", () => {
  it.each([true, false])("preserves ordinary push settings; admin=%s", async (admin) => {
    build.mockResolvedValue({ method: "POST", headers: new Headers() });
    const send = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", send);
    expect(await deliverPush(db(), "test", "{}", vapid, admin, "campaign")).toBe("accepted");
    expect(build.mock.calls[0]![0].options.ttl).toBe(admin ? 86400 : 300);
    expect(new Headers(send.mock.calls[0]![1].headers).get("Urgency")).toBe(admin ? "high" : null);
  });
  it("retries a rejected admin rate limit with provider delay, not a user push", async () => {
    build.mockResolvedValue({ method: "POST", headers: new Headers() });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(null, {
          status: 429,
          headers: { "Retry-After": "120" },
        }),
      ),
    );
    const delay = vi.fn();
    expect(await deliverPush(db(), "test", "{}", vapid, true, "campaign", delay)).toBe("retry");
    expect(delay).toHaveBeenCalledWith(120);
    expect(await deliverPush(db(), "test", "{}", vapid, false, "campaign")).toBe("failed");
  });
  it("does not resend an ambiguous network failure", async () => {
    build.mockResolvedValue({ method: "POST", headers: new Headers() });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    expect(await deliverPush(db(), "test", "{}", vapid, true, "campaign")).toBe("uncertain");
  });
});
