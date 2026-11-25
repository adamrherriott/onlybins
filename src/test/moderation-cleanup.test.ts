import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { cleanupMessage, moderationAction } from "@/lib/moderation-cleanup";
import {
  moderateWithCleanup,
  readPendingCleanups,
} from "@/lib/moderation-cleanup.server";

const binId = "00000000-0000-4000-8000-000000000001";
const userId = "00000000-0000-4000-8000-000000000002";
const lease = "00000000-0000-4000-8000-000000000003";
const path = `${userId}/photo.webp`;
type Client = SupabaseClient<Database>;

function fixture() {
  const events: string[] = [];
  const state = {
    binExists: true,
    claim: "claimed" as string,
    admin: true,
    user: userId,
    finishFails: false,
  };
  const rpc = vi.fn(async (name: string) => {
    events.push(name);
    if (name === "has_role") return { data: state.admin, error: null };
    if (name === "onlybins_claim_bin_cleanup")
      return {
        data:
          state.claim === "claimed"
            ? {
                state: "claimed",
                bin_id: binId,
                image_path: path,
                lease_token: lease,
              }
            : { state: state.claim },
        error: null,
      };
    if (name === "onlybins_finish_bin_cleanup") {
      if (state.finishFails)
        return { data: null, error: { message: "simulated failure" } };
      state.binExists = false;
    }
    return { data: null, error: null };
  });
  const bucket = vi.fn(async () => ({
    data: { id: "bin-images", public: false, versioning_status: "DISABLED" },
    error: null,
  }));
  const remove = vi.fn(async (_paths: string[]) => {
    events.push("storage.remove");
    return { data: [], error: null as unknown };
  });
  const info = vi.fn(async (_path: string) => {
    events.push("storage.info");
    return {
      data: null as unknown,
      error: { code: "NoSuchKey", statusCode: "404" } as unknown,
    };
  });
  const getUser = vi.fn(async () => ({
    data: { user: { id: state.user } },
    error: null,
  }));
  const maybeSingle = async () => ({
    data: state.binExists ? { id: binId } : null,
    error: null,
  });
  const raw = {
    rpc,
    auth: { getUser },
    storage: { getBucket: bucket, from: vi.fn(() => ({ remove, info })) },
    from: vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle }) }) })),
  };
  const client = raw as unknown as Client;
  const service = vi.fn(async () => client);
  const run = (action: "reject" | "retry" | "remove" | "approve" = "reject") =>
    moderateWithCleanup(client, userId, { binId, action }, service);
  return {
    events,
    state,
    rpc,
    bucket,
    remove,
    info,
    getUser,
    service,
    client,
    run,
  };
}

describe("admin upload cleanup", () => {
  it("rejects an unauthorised user before requesting a job or loading the service client", async () => {
    const f = fixture();
    f.state.admin = false;
    await expect(f.run()).rejects.toThrow("administrators only");
    expect(f.service).not.toHaveBeenCalled();
    expect(f.remove).not.toHaveBeenCalled();
    expect(f.events).toEqual(["has_role"]);
  });
  it("checks the current Auth identity, not just a token subject", async () => {
    const f = fixture();
    f.state.user = binId;
    await expect(f.run()).rejects.toThrow("sign in again");
    expect(f.rpc).not.toHaveBeenCalled();
    expect(f.service).not.toHaveBeenCalled();
  });
  it("deletes and checks the protected job path before finalising the row", async () => {
    const f = fixture();
    expect(await f.run()).toEqual({ status: "deleted" });
    expect(f.remove).toHaveBeenCalledWith([path]);
    expect(f.info).toHaveBeenCalledWith(path);
    expect(f.events).toEqual([
      "has_role",
      "onlybins_request_bin_cleanup",
      "onlybins_claim_bin_cleanup",
      "storage.remove",
      "storage.info",
      "onlybins_finish_bin_cleanup",
    ]);
  });
  it("retains the job and reports pending if Storage returns an error", async () => {
    const f = fixture();
    f.remove.mockResolvedValue({
      data: [],
      error: { statusCode: "403", code: "AccessDenied" },
    });
    const result = await f.run();
    expect(result).toEqual({ status: "pending", failure: "storage" });
    expect(f.state.binExists).toBe(true);
    expect(f.events).not.toContain("onlybins_finish_bin_cleanup");
    expect(f.rpc).toHaveBeenCalledWith("onlybins_fail_bin_cleanup", {
      _bin_id: binId,
      _lease_token: lease,
      _failure: "storage",
    });
    expect(cleanupMessage(result)).not.toMatch(/have been deleted/);
  });
  it("does not accept a silent no-op deletion when the file still exists", async () => {
    const f = fixture();
    f.info.mockResolvedValue({ data: { id: "still-present" }, error: null });
    expect(await f.run()).toEqual({ status: "pending", failure: "storage" });
    expect(f.events).not.toContain("onlybins_finish_bin_cleanup");
  });
  it("does not mistake a missing bucket or network failure for a missing file", async () => {
    for (const error of [
      { code: "NoSuchBucket", statusCode: "404" },
      { code: "InvalidJWT", statusCode: "403" },
      { message: "network failure" },
    ]) {
      const f = fixture();
      f.info.mockResolvedValue({ data: null, error });
      expect((await f.run()).status).toBe("pending");
      expect(f.events).not.toContain("onlybins_finish_bin_cleanup");
    }
  });
  it("retries database finalisation after the file has already been removed", async () => {
    const f = fixture();
    f.state.finishFails = true;
    expect(await f.run()).toEqual({ status: "pending", failure: "database" });
    f.state.finishFails = false;
    expect(await f.run("retry")).toEqual({ status: "deleted" });
    expect(
      f.rpc.mock.calls.filter(
        ([name]) => name === "onlybins_request_bin_cleanup",
      ),
    ).toHaveLength(1);
  });
  it("does not touch Storage for a busy or unsafe shared/path reference", async () => {
    for (const [claim, failure] of [
      ["busy", "busy"],
      ["blocked", "reference"],
    ]) {
      const f = fixture();
      f.state.claim = claim!;
      expect(await f.run()).toEqual({ status: "pending", failure });
      expect(f.remove).not.toHaveBeenCalled();
    }
  });
  it("only calls a missing job complete when the upload row is absent", async () => {
    const f = fixture();
    f.state.claim = "missing";
    expect(await f.run("retry")).toEqual({
      status: "pending",
      failure: "database",
    });
    f.state.binExists = false;
    expect(await f.run("retry")).toEqual({ status: "deleted" });
    expect(f.remove).not.toHaveBeenCalled();
  });
  it("keeps approval separate from privileged Storage operations", async () => {
    const f = fixture();
    expect(await f.run("approve")).toEqual({ status: "updated" });
    expect(f.service).not.toHaveBeenCalled();
    expect(f.rpc).toHaveBeenCalledWith("moderate_bin", {
      _bin_id: binId,
      _action: "approve",
    });
  });
  it("fails safely on missing service configuration and versioned buckets", async () => {
    const f = fixture();
    f.service.mockRejectedValue(new Error("missing config"));
    expect(await f.run()).toEqual({
      status: "pending",
      failure: "configuration",
    });
    expect(f.remove).not.toHaveBeenCalled();
    for (const versioning_status of ["ENABLED", "SUSPENDED"]) {
      const g = fixture();
      g.bucket.mockResolvedValue({
        data: { id: "bin-images", public: false, versioning_status },
        error: null,
      });
      expect(await g.run()).toEqual({
        status: "pending",
        failure: "configuration",
      });
      expect(g.remove).not.toHaveBeenCalled();
    }
  });
  it("does not trust a caller-supplied path, bucket, owner or lease", () => {
    for (const extra of [
      { image_path: "other/photo.webp" },
      { bucket: "avatars" },
      { ownerId: binId },
      { lease_token: lease },
    ]) {
      expect(
        moderationAction.safeParse({ binId, action: "reject", ...extra })
          .success,
      ).toBe(false);
    }
  });
  it("does not return private file paths from the pending list", async () => {
    const f = fixture();
    const originalRpc = f.rpc.getMockImplementation()!;
    f.rpc.mockImplementation(async (name) =>
      name !== "onlybins_pending_bin_cleanups"
        ? originalRpc(name)
        : ({
            data: [
              {
                bin_id: binId,
                action: "reject",
                requested_at: "2026-11-24T09:00:00Z",
                attempts: 1,
                last_failure: "storage",
                lease_until: null,
                image_path: path,
              },
            ],
            error: null,
          } as never),
    );
    await expect(readPendingCleanups(f.client, userId)).rejects.toThrow(
      /image_path/,
    );
    expect(f.rpc).toHaveBeenCalledWith("onlybins_pending_bin_cleanups");
  });
});
