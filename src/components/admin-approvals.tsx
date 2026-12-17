import { BinProfileLink } from "@/components/bin-profile-link";
import { AdminLocationButton } from "./admin-location-button";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { HoldToConfirm } from "@/components/hold-to-confirm";
import { ErrorState, Loading } from "@/components/onlybins";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { listByStatus } from "@/lib/bins-api";
import { categoryLabel, friendlyError } from "@/lib/bins";
import { cleanupIsBusy } from "@/lib/moderation-cleanup";
import {
  moderationTab,
  useModerationAction,
  useModerationJobs,
} from "@/hooks/use-moderation";
import type { z } from "zod";

export type ApprovalStatus = z.infer<typeof moderationTab>;

export function AdminApprovals({
  tab,
  setTab,
}: {
  tab: ApprovalStatus;
  setTab: (tab: ApprovalStatus) => void;
}) {
  const { isAdmin, ready } = useAuth();
  const [msg, setMsg] = useState("");
  const jobs = useModerationJobs(isAdmin);
  const q = useQuery({
    queryKey: ["mod", tab],
    enabled: isAdmin && tab !== "deletions",
    queryFn: () =>
      tab === "deletions" ? Promise.resolve([]) : listByStatus(tab),
  });
  const reports = useQuery({
    queryKey: ["mod-reports"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reports")
        .select("id, bin_id, reason, created_at")
        .eq("status", "open")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const act = useModerationAction(setMsg, setMsg);
  if (!ready) return <Loading />;
  if (!isAdmin)
    return (
      <ErrorState message="This area is for OnlyBins administrators only." />
    );
  const disabled = act.isPending || jobs.isPending || jobs.isError;
  // The timestamp changes on each poll even when the job data is unchanged,
  // so an abandoned attempt's retry button unlocks when its lease expires.
  const checkedAt = jobs.dataUpdatedAt;
  const queuedIds = new Set(jobs.data?.map((job) => job.bin_id) ?? []);
  const bins = q.data?.filter((bin) => !queuedIds.has(bin.id)) ?? [];

  return (
    <div>
      <div
        className="period-tabs flex-wrap"
        role="group"
        aria-label="Moderation views"
      >
        {(["pending", "approved", "rejected", "hidden"] as const).map(
          (status) => (
            <Button
              key={status}
              variant={tab === status ? "default" : "ghost"}
              onClick={() => setTab(status)}
            >
              {status}
            </Button>
          ),
        )}
        <Button
          variant={tab === "deletions" ? "default" : "ghost"}
          onClick={() => setTab("deletions")}
        >
          Deletion pending{jobs.data?.length ? ` (${jobs.data.length})` : ""}
        </Button>
      </div>
      <p role="status" className="text-sm my-3">
        {msg}
      </p>
      {jobs.isError && (
        <ErrorState
          message={friendlyError(jobs.error)}
          onRetry={() => void jobs.refetch()}
        />
      )}
      {tab === "deletions" ? (
        <>
          <p className="text-sm text-muted-foreground my-3">
            These uploads are hidden while deletion finishes. Retry a failed
            deletion here. A stopped attempt can be retried after two minutes.
          </p>
          {jobs.isPending ? (
            <Loading />
          ) : jobs.isError ? null : !jobs.data.length ? (
            <p className="empty-state">No pending deletions.</p>
          ) : (
            jobs.data.map((job) => (
              <div
                key={job.bin_id}
                className="rank-row moderation-deletion-row"
              >
                <div className="moderation-copy">
                  <h3>Upload {job.bin_id.slice(0, 8)}</h3>
                  <p>
                    {job.action === "reject" ? "Rejection" : "Removal"} ·{" "}
                    {job.attempts} {job.attempts === 1 ? "attempt" : "attempts"}
                  </p>
                  <p>
                    {job.last_failure === "reference"
                      ? "File reference needs review before deletion can finish."
                      : job.last_failure === "configuration"
                        ? "Check the server storage setup before retrying."
                        : cleanupIsBusy(job, checkedAt)
                          ? "Deletion in progress."
                          : "Deletion is not finished."}
                  </p>
                </div>
                <Button
                  size="sm"
                  disabled={disabled || cleanupIsBusy(job, checkedAt)}
                  onClick={() =>
                    act.submit({ binId: job.bin_id, action: "retry" })
                  }
                >
                  Retry deletion
                </Button>
              </div>
            ))
          )}
          {jobs.data?.length === 100 && (
            <p className="text-sm mt-3">
              Showing the first 100 pending deletions. Complete these to see the
              next ones.
            </p>
          )}
        </>
      ) : q.isPending || jobs.isPending ? (
        <Loading />
      ) : q.isError ? (
        <ErrorState
          message={friendlyError(q.error)}
          onRetry={() => void q.refetch()}
        />
      ) : !bins.length ? (
        <p className="empty-state">Nothing here.</p>
      ) : (
        bins.map((bin) => (
          <div key={bin.id} className="rank-row moderation-row">
            <BinProfileLink source="admin-approval"
              className="rank-photo-placeholder"
              to="/bin/$id"
              params={{ id: bin.id }}
              search={{ moderation: tab }}
              aria-label={`Review ${bin.title}`}
            >
              {bin.imageUrl && <img src={bin.imageUrl} alt="" />}
            </BinProfileLink>
            <div className="moderation-copy">
              <h3>
                <BinProfileLink source="admin-approval"
                  to="/bin/$id"
                  params={{ id: bin.id }}
                  search={{ moderation: tab }}
                  className="hover:underline"
                >
                  {bin.title}
                </BinProfileLink>
              </h3>
              <p>
                {bin.city}, {bin.country} · {categoryLabel(bin.category)} · @
                {bin.username}
              </p>
              <p>{bin.caption}</p>
            </div>
            <div className="moderation-actions">
              <AdminLocationButton bin={bin} disabled={disabled} />
              {tab !== "approved" && tab !== "rejected" && (
                <Button
                  size="sm"
                  disabled={disabled}
                  onClick={() =>
                    act.submit({ binId: bin.id, action: "approve" })
                  }
                >
                  Approve
                </Button>
              )}
              {(tab === "pending" || tab === "rejected") && (
                <HoldToConfirm
                  size="sm"
                  variant="outline"
                  disabled={disabled}
                  label={tab === "rejected" ? "Hold to delete" : "Hold to reject"}
                  confirmation="Reject and permanently delete this photo and upload record?"
                  onConfirm={() => act.submit({ binId: bin.id, action: "reject" })}
                />
              )}
              {tab === "approved" && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={disabled}
                  onClick={() => act.submit({ binId: bin.id, action: "hide" })}
                >
                  Hide
                </Button>
              )}
              <HoldToConfirm
                size="sm"
                variant="destructive"
                disabled={disabled}
                label="Hold to remove"
                confirmation="Permanently delete this photo and upload record?"
                onConfirm={() => act.submit({ binId: bin.id, action: "remove" })}
              />
            </div>
          </div>
        ))
      )}
      <div className="side-rule" />
      <h2 id="open-reports" className="text-2xl">Open reports</h2>
      {reports.isError ? (
        <ErrorState
          message={friendlyError(reports.error)}
          onRetry={() => void reports.refetch()}
        />
      ) : reports.data?.length ? (
        reports.data.map((report) => (
          <p key={report.id} className="text-sm mt-2">
            Bin {report.bin_id.slice(0, 8)} — {report.reason}
          </p>
        ))
      ) : (
        <p className="text-sm text-muted-foreground mt-2">No open reports.</p>
      )}
    </div>
  );
}
