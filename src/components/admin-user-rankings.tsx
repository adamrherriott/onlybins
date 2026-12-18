import { AnimatedScore } from "@/components/animated-score";
import { rankingWindow, useRankingMotion } from "@/hooks/use-ranking-motion";
import { adminDetailsQuery } from "@/lib/admin-details";
import { previousBinfluencerWeek, binfluencersWindow } from "@/lib/binfluencers";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ErrorState, Loading } from "@/components/onlybins";
import { binboardPeriods, type BinboardPeriod } from "@/lib/binboard";
import { type BinfluencersSort } from "@/lib/binfluencers";
import { getAdminUserRankings, getAdminWeeklyBinfluencer } from "@/lib/admin-users.functions";

const adminRankingLabels = {
  bins: "Bins uploaded",
  shared: "Votes cast",
  loves: "Loves received",
  lover: "Bin Lover score",
} satisfies Record<BinfluencersSort, string>;

const number = new Intl.NumberFormat("en-GB");
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function AdminUserRankings({
  userId,
  period,
  sort,
  full,
  onChange,
}: {
  userId: string;
  period: BinboardPeriod;
  sort: BinfluencersSort;
  full: boolean;
  onChange: (period: BinboardPeriod, sort: BinfluencersSort) => void;
}) {
  const query = useQuery({
    queryKey: ["admin-user-rankings", userId, period, sort, full],
    queryFn: () => getAdminUserRankings({ data: { period, sort, full } }),
    refetchInterval: 60_000,
  });
  const result = query.data?.map((row) => ({
    ...row,
    total: {
      bins: row.binCount,
      shared: row.votes,
      loves: row.loveCount,
      lover: row.score,
    }[sort],
  }));

  const ranking = useRankingMotion<HTMLTableSectionElement>(
    "admin:users:" + (full ? "all:" : "top:") + sort + ":" + period,
    rankingWindow(period, new Date(query.dataUpdatedAt || Date.now())),
    result?.map((row) => row.username),
    query.isSuccess && !query.isFetching,
    true,
    query.dataUpdatedAt,
  );

  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
      <h2 className="mb-3 text-lg font-semibold">
        {full ? (
          "All users"
        ) : (
          <Link
            className="text-primary underline"
            to="/admin"
            search={{ view: "users", status: "pending", period, sort }}
          >
            Top users
          </Link>
        )}
      </h2>
      <div className="mb-3 flex flex-wrap gap-3">
        <label className="field">
          Period
          <select
            value={period}
            onChange={(event) => onChange(event.target.value as BinboardPeriod, sort)}
          >
            {binboardPeriods.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Rank by
          <select
            value={sort}
            onChange={(event) => onChange(period, event.target.value as BinfluencersSort)}
          >
            {Object.entries(adminRankingLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {query.isPending && <Loading label="Loading rankings…" />}
      {query.isError && (
        <ErrorState message="Could not load rankings." onRetry={() => void query.refetch()} />
      )}
      {result &&
        (result.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th className="py-2">Rank</th>
                  <th>User</th>
                  <th className="text-right">{adminRankingLabels[sort]}</th>
                </tr>
              </thead>
              <tbody ref={ranking}>
                {result.map((row) => (
                  <tr
                    key={row.username}
                    data-ranking-id={row.username}
                    className="border-b last:border-0"
                  >
                    <td className="py-2 tabular-nums">{row.rank || "—"}</td>
                    <td className="break-all">@{row.username}</td>
                    <td className="text-right tabular-nums">
                      <AnimatedScore
                        id="total"
                        value={row.total}
                        digits={sort === "lover" ? 1 : 0}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No activity for this ranking yet.</p>
        ))}
      <p className="mt-2 text-sm text-muted-foreground">
        {sort === "shared" ? "Counts all recorded votes." : "Uses the Binfluencers scoring rules."}{" "}
        Periods use UTC calendar dates.
      </p>
    </section>
  );
}

export function AdminWeeklyBinfluencer({ userId }: { userId: string }) {
  const current = useQuery({
    queryKey: ["admin-weekly-binfluencer", userId, false],
    queryFn: () => getAdminWeeklyBinfluencer({ data: { completed: false } }),
    refetchInterval: 60_000,
  });
  const completed = useQuery({
    ...adminDetailsQuery("winners", userId),
    select: (winners) => {
      const previous = binfluencersWindow("weekly", previousBinfluencerWeek()).startAt?.slice(
        0,
        10,
      );
      const winner = winners.find(
        (entry) => entry.kind === "binfluencer" && entry.week === previous,
      );
      return winner ? { username: winner.name, score: winner.score, week: winner.week } : null;
    },
  });
  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
      <h2 className="mb-3 text-lg font-semibold">Binfluencer of the Week</h2>
      {[
        { label: "Last completed week", query: completed },
        { label: "This week’s leader", query: current },
      ].map(({ label, query }) => (
        <div key={label} className="mb-3">
          <h3 className="font-medium">{label}</h3>
          {query.isPending && <Loading label="Loading Bin Lover scores…" />}
          {query.isError && (
            <ErrorState message="Could not load the result." onRetry={() => void query.refetch()} />
          )}
          {query.isSuccess &&
            (query.data ? (
              <p>
                @{query.data.username} · {number.format(query.data.score)} points
                {query.data.week && (
                  <span className="text-muted-foreground">
                    {" "}
                    · Week of {date.format(new Date(query.data.week))}
                  </span>
                )}
              </p>
            ) : (
              <p>No eligible activity.</p>
            ))}
        </div>
      ))}
      <Link
        className="text-primary underline"
        to="/binfluencers"
        search={{ period: "weekly", sort: "lover" }}
      >
        View weekly Bin Lover rankings
      </Link>
    </section>
  );
}
