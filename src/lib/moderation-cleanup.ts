import { z } from "zod";

export const moderationAction = z
  .object({
    binId: z.string().uuid(),
    action: z.enum(["approve", "hide", "reject", "remove", "retry"]),
  })
  .strict();
export type ModerationAction = z.infer<typeof moderationAction>;

export const pendingCleanup = z
  .object({
    bin_id: z.string().uuid(),
    action: z.enum(["reject", "remove"]),
    requested_at: z.string(),
    attempts: z.number().int().nonnegative(),
    last_failure: z
      .enum(["reference", "storage", "configuration", "database"])
      .nullable(),
    lease_until: z.string().nullable(),
  })
  .strict();
export type PendingCleanup = z.infer<typeof pendingCleanup>;
export type CleanupFailure =
  "reference" | "storage" | "configuration" | "database" | "busy";
export type ModerationResult =
  | { status: "updated" }
  | { status: "deleted" }
  | { status: "pending"; failure: CleanupFailure };

export function cleanupMessage(result: ModerationResult): string {
  if (result.status === "updated") return "Moderation updated.";
  if (result.status === "deleted")
    return "The photo and upload record have been deleted.";
  if (result.failure === "reference")
    return "Deletion needs a file-reference review. The upload is hidden and remains in Deletion pending.";
  if (result.failure === "configuration")
    return "Deletion is not finished. Check the server storage setup, then retry in Deletion pending.";
  if (result.failure === "busy")
    return "Deletion is already being processed. Check Deletion pending for its result.";
  return "Deletion is not finished. The upload is hidden. Retry in Deletion pending.";
}

export function cleanupIsBusy(job: PendingCleanup, now = Date.now()): boolean {
  return job.lease_until !== null && Date.parse(job.lease_until) > now;
}
