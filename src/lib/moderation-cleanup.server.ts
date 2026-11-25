import "@tanstack/react-start/server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  pendingCleanup,
  type ModerationAction,
  type ModerationResult,
} from "./moderation-cleanup";

type Client = SupabaseClient<Database>;
// Add just the reviewed RPC signatures locally; never edit generated DB types.
type CleanupDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Functions"> & {
    Functions: Database["public"]["Functions"] & {
      onlybins_request_bin_cleanup: {
        Args: { _bin_id: string; _action: string };
        Returns: undefined;
      };
      onlybins_pending_bin_cleanups: {
        Args: Record<string, never>;
        Returns: Json;
      };
      onlybins_claim_bin_cleanup: {
        Args: { _bin_id: string; _administrator_id: string };
        Returns: Json;
      };
      onlybins_fail_bin_cleanup: {
        Args: { _bin_id: string; _lease_token: string; _failure: string };
        Returns: undefined;
      };
      onlybins_finish_bin_cleanup: {
        Args: { _bin_id: string; _lease_token: string };
        Returns: undefined;
      };
    };
  };
};
const cleanupClient = (client: Client) =>
  client as unknown as SupabaseClient<CleanupDatabase>;
const claimSchema = z.discriminatedUnion("state", [
  z
    .object({
      state: z.literal("claimed"),
      bin_id: z.string().uuid(),
      image_path: z.string().min(1),
      lease_token: z.string().uuid(),
    })
    .strict(),
  z.object({ state: z.literal("missing") }).strict(),
  z.object({ state: z.literal("busy") }).strict(),
  z.object({ state: z.literal("blocked") }).strict(),
]);

export async function verifyModerator(
  client: Client,
  userId: string,
): Promise<void> {
  // Unlike a signature-only JWT check, this also checks the current Auth user.
  const user = await client.auth.getUser();
  if (user.error || user.data.user?.id !== userId)
    throw new Error("Please sign in again.");
  const role = await client.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (role.error || role.data !== true)
    throw new Error("This area is for OnlyBins administrators only.");
}

export async function readPendingCleanups(client: Client, userId: string) {
  await verifyModerator(client, userId);
  const result = await cleanupClient(client).rpc(
    "onlybins_pending_bin_cleanups",
  );
  if (result.error)
    throw new Error(
      "Could not load pending deletions. Check that the cleanup SQL is installed, then refresh.",
    );
  return z.array(pendingCleanup).parse(result.data);
}

function missingObject(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? error.code : undefined;
  const status = "statusCode" in error ? String(error.statusCode) : undefined;
  // A missing bucket, authentication failure or network error is not absence.
  return code === "NoSuchKey" || (!code && status === "404");
}

export async function moderateWithCleanup(
  client: Client,
  userId: string,
  input: ModerationAction,
  getServiceClient: () => Promise<Client>,
): Promise<ModerationResult> {
  await verifyModerator(client, userId);
  if (input.action === "approve" || input.action === "hide") {
    const result = await client.rpc("moderate_bin", {
      _bin_id: input.binId,
      _action: input.action,
    });
    if (result.error)
      throw new Error(
        "Could not update this upload. Refresh Moderation and check for a pending deletion.",
      );
    return { status: "updated" };
  }
  if (input.action !== "retry") {
    const requested = await cleanupClient(client).rpc(
      "onlybins_request_bin_cleanup",
      { _bin_id: input.binId, _action: input.action },
    );
    if (requested.error)
      throw new Error(
        "Could not start deletion. Check that the cleanup SQL is installed, then refresh Moderation.",
      );
  }

  let service: Client;
  try {
    service = await getServiceClient();
  } catch {
    return { status: "pending", failure: "configuration" };
  }
  const admin = cleanupClient(service);
  let leaseToken: string | undefined;
  let failure: "storage" | "configuration" | "database" = "database";
  try {
    const claimed = await admin.rpc("onlybins_claim_bin_cleanup", {
      _bin_id: input.binId,
      _administrator_id: userId,
    });
    if (claimed.error) throw new Error("Claim failed");
    const claim = claimSchema.parse(claimed.data);
    if (claim.state === "busy") return { status: "pending", failure: "busy" };
    if (claim.state === "blocked")
      return { status: "pending", failure: "reference" };
    if (claim.state === "missing") {
      const row = await client
        .from("bins")
        .select("id")
        .eq("id", input.binId)
        .maybeSingle();
      if (row.error || row.data)
        return { status: "pending", failure: "database" };
      return { status: "deleted" };
    }
    if (claim.bin_id !== input.binId)
      throw new Error("Unexpected cleanup target");
    leaseToken = claim.lease_token;

    failure = "configuration";
    const bucket = await service.storage.getBucket("bin-images");
    if (
      bucket.error ||
      !bucket.data ||
      bucket.data.id !== "bin-images" ||
      bucket.data.public ||
      (bucket.data.versioning_status !== undefined &&
        bucket.data.versioning_status !== "DISABLED")
    ) {
      // Versioned/suspended buckets need a separate all-versions deletion flow.
      throw new Error("Unsupported storage configuration");
    }

    failure = "storage";
    const storage = service.storage.from("bin-images");
    // The exact path is from the protected DB job, never from the browser.
    const removed = await storage.remove([claim.image_path]);
    if (removed.error && !missingObject(removed.error))
      throw new Error("Storage removal failed");
    const check = await storage.info(claim.image_path);
    if (check.data || !missingObject(check.error))
      throw new Error("Storage absence not confirmed");

    failure = "database";
    // Temporary preview-only fault for the explicitly disposable retry test.
    // Remove this block before merging the review branch.
    if (input.binId === "e06211b0-8026-41c7-9f0a-ade0e795e876") {
      throw new Error("Controlled preview interruption before finalisation");
    }
    const finished = await admin.rpc("onlybins_finish_bin_cleanup", {
      _bin_id: input.binId,
      _lease_token: leaseToken,
    });
    if (finished.error) throw new Error("Finalisation failed");
    return { status: "deleted" };
  } catch {
    if (leaseToken) {
      // A failed failure-report request still leaves a durable job. Its lease
      // expires after two minutes, so another administrator can retry it.
      try {
        await admin.rpc("onlybins_fail_bin_cleanup", {
          _bin_id: input.binId,
          _lease_token: leaseToken,
          _failure: failure,
        });
      } catch {
        /* The outstanding job is the retry source of truth. */
      }
    }
    return { status: "pending", failure };
  }
}
