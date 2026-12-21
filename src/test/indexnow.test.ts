import { describe, expect, it, vi } from "vitest";
import { processIndexNowQueue } from "../lib/indexnow-queue.server";

describe("IndexNow queue", () => {
  const entry = { bin_id: "12345678-1234-1234-1234-123456789abc", revision: "revision" };
  it.each(["accepted", "retry", "disabled"] as const)("handles %s", async (status) => {
    const queue = { batch: vi.fn(async () => [entry]), finish: vi.fn(async () => {}) };
    const submit = vi.fn(async () => status);
    await processIndexNowQueue(queue, "https://onlybins.app/api/internal/push-batch", submit);
    expect(submit).toHaveBeenCalledWith([entry.bin_id], "https://onlybins.app/api/internal/push-batch");
    if (status === "disabled") expect(queue.finish).not.toHaveBeenCalled();
    else expect(queue.finish).toHaveBeenCalledWith(entry, status === "accepted");
  });
  it("does not submit an empty queue", async () => {
    const submit = vi.fn(async () => "accepted" as const);
    await processIndexNowQueue({ batch: async () => [], finish: async () => {} }, "https://onlybins.app", submit);
    expect(submit).not.toHaveBeenCalled();
  });
});
