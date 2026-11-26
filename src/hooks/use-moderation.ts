import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { friendlyError } from "@/lib/bins";
import {
  cleanupMessage,
  type ModerationAction,
} from "@/lib/moderation-cleanup";
import {
  listPendingDeletions,
  moderateSubmission,
} from "@/lib/moderation-cleanup.functions";

export const moderationBinTab = z.enum([
  "pending",
  "approved",
  "rejected",
  "hidden",
]);
export const moderationTab = moderationBinTab.or(z.literal("deletions"));

export function useModerationJobs(enabled: boolean) {
  return useQuery({
    queryKey: ["mod-deletions"],
    enabled,
    queryFn: () => listPendingDeletions(),
    refetchInterval: 5000,
  });
}

export function useModerationAction(
  onSuccess: (message: string) => void,
  onError: (message: string) => void,
) {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (data: ModerationAction) => moderateSubmission({ data }),
    onSuccess: (result, { action }) =>
      onSuccess(
        action === "approve" && result.status === "updated"
          ? "Bin approved."
          : cleanupMessage(result),
      ),
    onError: (error) => onError(friendlyError(error)),
    // Refresh after a lost response too, since the server may have applied the action.
    onSettled: () => {
      void qc.invalidateQueries();
    },
  });

  function submit(data: ModerationAction) {
    if (mutation.isPending) return;
    if (
      data.action === "reject" &&
      !window.confirm(
        "Reject this upload and permanently delete its photo and upload record?",
      )
    )
      return;
    mutation.mutate(data);
  }

  return { submit, isPending: mutation.isPending };
}
