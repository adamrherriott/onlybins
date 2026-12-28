import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ErrorState, Loading } from "@/components/onlybins";
import {
  adminDate,
  adminTimestamp,
  adminDetailsQuery,
  winnerLabels,
  type ArchivedWinner,
} from "@/lib/admin-details";

export function AdminAttention({ userId }: { userId: string }) {
  const query = useQuery(adminDetailsQuery("attention", userId));
  return (
    <section className="rounded-2xl border bg-card p-4 sm:p-5">
      <h2 className="mb-3 text-lg font-semibold">Needs attention</h2>
      {query.isPending && <Loading label="Loading moderation counts…" />}
      {query.isError && (
        <ErrorState
          message="Could not load moderation counts."
          onRetry={() => void query.refetch()}
        />
      )}
      {query.data && (
        <ul className="flex flex-wrap gap-4">
          <li>
            <Link
              to="/admin"
              search={{ view: "approvals", status: "pending" }}
              className="text-primary underline"
            >
              Pending approvals ({query.data.pending})
            </Link>
          </li>
          <li>
            {query.data.oldest ? (
              <>Oldest submission · {adminTimestamp.format(new Date(query.data.oldest))}</>
            ) : (
              "No submissions awaiting approval"
            )}
          </li>
          <li>
            <Link
              to="/admin"
              search={{ view: "approvals", status: "pending" }}
              hash="open-reports"
              className="text-primary underline"
            >
              Open reports ({query.data.reports})
            </Link>
          </li>
        </ul>
      )}
    </section>
  );
}

export function AdminUserDirectory({ userId }: { userId: string }) {
  const query = useQuery(adminDetailsQuery("users", userId));
  const [search, setSearch] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState(0);
  const matches = (query.data ?? []).filter(
    (user) =>
      !search.trim() ||
      user.username?.toLowerCase().includes(search.trim().toLowerCase().replace(/^@/, "")),
  );
  const pageSize = 25;
  const currentPage = Math.min(page, Math.max(0, Math.ceil(matches.length / pageSize) - 1));
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
      <h2 className="text-lg font-semibold">User directory</h2>
      <label className="field max-w-sm">
        Search by username
        <input
          type="search"
          ref={searchInput}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(0);
          }}
        />
      </label>
      {query.isPending && <Loading label="Loading users…" />}
      {query.isError && (
        <ErrorState
          message="Could not load the user directory."
          onRetry={() => void query.refetch()}
        />
      )}
      {query.isSuccess && (
        <>
          <p role="status" className="text-sm text-muted-foreground">
            {matches.length} matching accounts · Uploads and votes are all time
          </p>
          {matches.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left text-sm">
                <thead>
                  <tr className="border-b">
                    {["User", "Joined", "Email", "Profile picture", "Uploads", "Votes"].map(
                      (column) => (
                        <th
                          scope="col"
                          className={
                            column === "Uploads" || column === "Votes" ? "p-2 text-right" : "p-2"
                          }
                          key={column}
                        >
                          {column}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {matches
                    .slice(currentPage * pageSize, (currentPage + 1) * pageSize)
                    .map((user) => (
                      <tr key={user.id} className="border-b last:border-0">
                        <th scope="row" className="p-2 font-medium">
                          {user.username ? "@" + user.username : "Awaiting profile"}
                        </th>
                        <td className="p-2">{adminDate.format(new Date(user.joined))}</td>
                        <td className="p-2">{user.verified ? "Verified" : "Unverified"}</td>
                        <td className="p-2">{user.avatar ? "Yes" : "No"}</td>
                        <td className="p-2 text-right tabular-nums">{user.uploads}</td>
                        <td className="p-2 text-right tabular-nums">{user.votes}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-2">
              <p>{search.trim() ? "No users match that search." : "No users to show yet."}</p>
              {search.trim() && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setPage(0);
                    searchInput.current?.focus();
                  }}
                >
                  Clear search
                </Button>
              )}
            </div>
          )}
          {matches.length > pageSize && (
            <nav className="flex flex-wrap items-center gap-3" aria-label="User directory pages">
              <Button
                variant="outline"
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
              >
                Previous
              </Button>
              <span>Page {currentPage + 1}</span>
              <Button
                variant="outline"
                disabled={(currentPage + 1) * pageSize >= matches.length}
                onClick={() => setPage(currentPage + 1)}
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

export function AdminSignupFunnel({ userId }: { userId: string }) {
  const query = useQuery(adminDetailsQuery("funnel", userId));
  return (
    <section className="rounded-2xl border bg-card p-4 sm:p-5">
      <h2 className="mb-2 text-lg font-semibold">New-user funnel</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        Accounts created in the last 30 days. Activity uses votes and uploads still on record.
      </p>
      {query.isPending && <Loading label="Loading sign-up funnel…" />}
      {query.isError && (
        <ErrorState
          message="Could not load the sign-up funnel."
          onRetry={() => void query.refetch()}
        />
      )}
      {query.data && (
        <ol className="space-y-3">
          {[
            { label: "Signed up", value: query.data.registered },
            { label: "Verified email", value: query.data.verified },
            { label: "Voted or uploaded", value: query.data.active },
          ].map(({ label, value }) => {
            const percent = query.data.registered
              ? Math.round((value * 100) / query.data.registered)
              : 0;
            return (
              <li key={label}>
                <div className="flex justify-between gap-2 text-sm">
                  <span>{label}</span>
                  <strong>
                    {value} ({percent}%)
                  </strong>
                </div>
                <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: percent + "%" }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export function AdminWinnersArchive({
  userId,
  prepare,
}: {
  userId: string;
  prepare: (winner: ArchivedWinner) => void;
}) {
  const query = useQuery(adminDetailsQuery("winners", userId));
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
      <h2 className="text-lg font-semibold">Weekly winners archive</h2>
      <p className="text-sm text-muted-foreground">
        Weeks close Monday at 00:00 UTC. Earlier results were reconstructed from retained records.
      </p>
      {query.isPending && <Loading label="Loading past winners…" />}
      {query.isError && (
        <ErrorState message="Could not load the archive." onRetry={() => void query.refetch()} />
      )}
      {query.data?.length === 0 && <p>No completed weeks with eligible activity yet.</p>}
      {query.data && (
        <ul className="divide-y">
          {query.data.map((winner) => (
            <li
              key={winner.kind + winner.week}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="text-sm text-muted-foreground">
                  Week of {adminDate.format(new Date(winner.week))} · {winnerLabels[winner.kind]}
                  {(winner.jointCount ?? 1) > 1 ? " · joint winners" : ""}
                </p>
                <p className="font-medium">
                  {winner.kind === "binfluencer" ? "@" : ""}
                  {winner.name} · {winner.score}{" "}
                  {winner.kind === "bin" && winner.scoring !== "combined"
                    ? winner.score === 1
                      ? "Love"
                      : "Loves"
                    : winner.score === 1
                      ? "point"
                      : "points"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {winner.lastAccepted
                    ? "Last accepted by a push service · " +
                      adminTimestamp.format(new Date(winner.lastAccepted))
                    : winner.lastQueued
                      ? "Last queued · " + adminTimestamp.format(new Date(winner.lastQueued))
                      : "No subscriber announcement recorded"}
                </p>
              </div>
              {winner.canSend && (
                <Button variant="outline" onClick={() => prepare(winner)}>
                  Prepare push
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
