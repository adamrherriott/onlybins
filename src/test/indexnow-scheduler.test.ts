import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runIndexNowJob } from "@/lib/indexnow-job.server";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc } }));

const endpoint = "https://onlybins.app/api/internal/push-batch";
const entry = { bin_id: "87bcfcfb-992b-43eb-bdb1-549d43c4cf74", revision: "test" };
const send = vi.fn<typeof fetch>();
const call = (result: unknown) => ({ abortSignal: vi.fn().mockResolvedValue(result) });

describe("scheduled IndexNow work", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", send);
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "false");
    vi.stubEnv("ONLYBINS_INDEXNOW_ENABLED", "1");
    vi.stubEnv("ONLYBINS_INDEXNOW_KEY", "test-key-12345678");
    vi.stubEnv("SUPABASE_URL", "https://hzlfivmhavnaglxtnzcp.supabase.co");
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it("does not claim in preview or after emergency switch-off", async () => {
    await runIndexNowJob("https://preview.example/api/internal/push-batch");
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "true");
    await runIndexNowJob(endpoint);
    vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "false");
    vi.stubEnv("ONLYBINS_INDEXNOW_ENABLED", "0");
    await runIndexNowJob(endpoint);
    expect(rpc).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
  it("uses deadlines and lets an unsettled lease expire without another send", async () => {
    const read = call({ data: [entry] });
    const finish = call({ error: {} });
    rpc.mockReturnValueOnce(read).mockReturnValueOnce(finish);
    send.mockResolvedValue(new Response(null, { status: 202 }));
    await expect(runIndexNowJob(endpoint)).rejects.toThrow(/acknowledgement/);
    expect(rpc.mock.calls).toEqual([
      ["onlybins_indexnow_claim"],
      ["onlybins_indexnow_settle", { p_entries: [entry], p_outcome: "202" }],
    ]);
    for (const step of [read, finish]) {
      expect(step.abortSignal.mock.calls[0]?.[0]).toBeInstanceOf(AbortSignal);
    }
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[1]?.redirect).toBe("error");
  });
  it("does not start an HTTP request if a delayed claim exhausts the job budget", async () => {
    let clock = Date.now();
    vi.spyOn(Date, "now").mockImplementation(() => clock);
    rpc.mockReturnValueOnce({
      abortSignal: async () => {
        clock += 14000;
        return { data: [entry] };
      },
    });
    await expect(runIndexNowJob(endpoint)).rejects.toThrow(/budget/);
    expect(send).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledOnce();
  });
  it("reports rate limiting with aggregate fields only", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    rpc.mockReturnValueOnce(call({ data: [entry] })).mockReturnValueOnce(call({ data: 1 }));
    send.mockResolvedValue(new Response(null, { status: 429 }));
    await runIndexNowJob(endpoint);
    expect(warning).toHaveBeenCalledWith("IndexNow retry scheduled", { outcome: "429", urls: 1 });
  });
});
