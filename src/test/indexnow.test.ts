import { describe, expect, it, vi } from "vitest";
import { processIndexNowQueue } from "../lib/indexnow-queue.server";

describe("IndexNow queue", () => {
  const entry = { bin_id: "12345678-1234-1234-1234-123456789abc", revision: "revision" };
  it.each(["200", "202", "429", "network", "disabled"] as const)("handles %s", async (status) => {
    const queue = { batch: vi.fn(async () => [entry]), finish: vi.fn(async () => {}) };
    const submit = vi.fn(async () => status);
    await processIndexNowQueue(queue, "https://onlybins.app/api/internal/push-batch", submit);
    expect(submit).toHaveBeenCalledWith(
      [entry.bin_id],
      "https://onlybins.app/api/internal/push-batch",
    );
    if (status === "disabled") expect(queue.finish).not.toHaveBeenCalled();
    else expect(queue.finish).toHaveBeenCalledWith([entry], status);
  });
  it("propagates failed reads and settlements without resending", async () => {
    const submit = vi.fn(async () => "202");
    const queue = {
      batch: vi.fn().mockRejectedValueOnce(new Error("Read failed")).mockResolvedValue([entry]),
      finish: vi.fn().mockRejectedValue(new Error("Settle failed")),
    };
    const run = () => processIndexNowQueue(queue, "https://onlybins.app", submit);
    await expect(run()).rejects.toThrow("Read failed");
    expect(submit).not.toHaveBeenCalled();
    await expect(run()).rejects.toThrow("Settle failed");
    expect(submit).toHaveBeenCalledTimes(1);
    expect(queue.finish).toHaveBeenCalledWith([entry], "202");
  });
  it("does not submit an empty queue", async () => {
    const submit = vi.fn(async () => "200" as const);
    await processIndexNowQueue(
      { batch: async () => [], finish: async () => {} },
      "https://onlybins.app",
      submit,
    );
    expect(submit).not.toHaveBeenCalled();
  });
});

import { submitIndexNow } from "../lib/indexnow.server";
import { afterEach, beforeEach } from "vitest";

describe("IndexNow HTTP safeguards", () => {
  const id = "12345678-1234-1234-1234-123456789abc";
  beforeEach(() => {
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "false");
    vi.stubEnv("ONLYBINS_INDEXNOW_ENABLED", "1");
    vi.stubEnv("ONLYBINS_INDEXNOW_KEY", "test-key-12345678");
    vi.stubEnv("SUPABASE_URL", "https://hzlfivmhavnaglxtnzcp.supabase.co");
  });
  afterEach(() => vi.unstubAllEnvs());
  it.each([200, 202, 400, 403, 422, 429, 500, 503])("handles HTTP %s", async (status) => {
    const send = vi.fn<typeof fetch>(async () => new Response(null, { status }));
    expect(await submitIndexNow([id, id, "invalid"], "https://onlybins.app", send)).toBe(
      status >= 500 ? "5xx" : String(status),
    );
    expect(send).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(String(send.mock.calls[0]?.[1]?.body));
    expect(payload.urlList).toEqual(["https://onlybins.app/bin/" + id]);
  });
  it.each([
    ["VITE_ONLYBINS_ISOLATED_TEST", "true"],
    ["ONLYBINS_INDEXNOW_ENABLED", "0"],
    ["SUPABASE_URL", "https://kblmoatoltkyqwkbhryp.supabase.co"],
    ["ONLYBINS_INDEXNOW_KEY", ""],
  ])("blocks %s", async (name, value) => {
    vi.stubEnv(name, value);
    const send = vi.fn<typeof fetch>();
    expect(await submitIndexNow([id], "https://onlybins.app", send)).toBe("disabled");
    expect(send).not.toHaveBeenCalled();
  });
  it("separates timeouts from other transport failures", async () => {
    const send = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(Object.assign(new Error(), { name: "TimeoutError" }))
      .mockRejectedValueOnce(new TypeError("Offline"));
    expect(await submitIndexNow([id], "https://onlybins.app", send)).toBe("timeout");
    expect(await submitIndexNow([id], "https://onlybins.app", send)).toBe("network");
    expect(send.mock.calls[0]?.[1]?.signal).toBeDefined();
  });
  it("blocks preview origin even with production settings", async () => {
    const send = vi.fn<typeof fetch>();
    expect(await submitIndexNow([id], "https://preview.workers.dev", send)).toBe("disabled");
    expect(send).not.toHaveBeenCalled();
  });
});
