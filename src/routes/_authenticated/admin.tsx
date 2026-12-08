import {
  AdminUserRankings,
  AdminWeeklyBinfluencer,
} from "@/components/admin-user-rankings";
import { parseBinboardPeriod, type BinboardPeriod } from "@/lib/binboard";
import {
  parseBinfluencersSort,
  type BinfluencersSort,
} from "@/lib/binfluencers";
import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  createFileRoute,
  Link,
  type SearchSchemaInput,
} from "@tanstack/react-router";
import {
  AdminApprovals,
  type ApprovalStatus,
} from "@/components/admin-approvals";
import { PushSend } from "@/components/push-send";
import { moderationTab } from "@/hooks/use-moderation";
import { AdminBinCatalogue } from "@/components/admin-bin-catalogue";
import { Button } from "@/components/ui/button";
import { ErrorState, Loading, PageHeading } from "@/components/onlybins";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

const adminViews = [
  { id: "overview", label: "Overview" },
  { id: "bins", label: "Bins" },
  { id: "approvals", label: "Approvals" },
  { id: "push", label: "Push notifications" },
] as const;

type AdminSearch = SearchSchemaInput & {
  view?: (typeof adminViews)[number]["id"] | "users";
  status?: ApprovalStatus;
  period?: BinboardPeriod;
  sort?: BinfluencersSort;
};

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (search: AdminSearch) => ({
    view:
      search["view"] === "users"
        ? ("users" as const)
        : (adminViews.find((item) => item.id === search["view"])?.id ??
          "overview"),
    period:
      search["period"] === undefined
        ? ("all" as const)
        : parseBinboardPeriod(search["period"]),
    sort:
      search["sort"] === undefined
        ? ("bins" as const)
        : parseBinfluencersSort(search["sort"]),
    status: moderationTab.safeParse(search["status"]).data ?? "pending",
  }),
  head: () => ({
    meta: [{ title: "OnlyBins Admin" }, { name: "robots", content: "noindex" }],
  }),
  component: Admin,
});

const metrics = {
  daily: "Daily active",
  weekly: "Weekly active",
  monthly: "Monthly active",
  registered: "Registered accounts",
  signups: "New sign-ups",
  uploads: "Uploads",
  loves: "Loves and Passes",
} as const;

type Metric = keyof typeof metrics;
type Day = Record<Metric | "passes", number> & { day: string };
type Overview = {
  registered: number;
  published: number;
  votes: number;
  pending: number;
  series: Day[];
  weekEnds: string;
  pastWinners: {
    week: string;
    id: string;
    title: string;
    uploader: string;
    loves: number;
  }[];
  weeklyBins: { id: string; title: string; rank: number; loves: number }[];
};

const number = new Intl.NumberFormat("en-GB");
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Admin() {
  const { user, ready, isAdmin, adminLoading } = useAuth();
  const { view, status, period, sort } = Route.useSearch();
  const navigate = Route.useNavigate();
  if (!ready || adminLoading) return <Loading />;
  const changeRankings = (
    nextPeriod: BinboardPeriod,
    nextSort: BinfluencersSort,
  ) =>
    void navigate({
      search: { view, status, period: nextPeriod, sort: nextSort },
      resetScroll: false,
    });
  if (!user || !isAdmin)
    return (
      <ErrorState message="This area is for OnlyBins administrators only." />
    );
  return (
    <div className="space-y-4">
      <PageHeading
        title="OnlyBins Admin"
        subtitle="Community activity, bins and moderation."
      />
      <nav className="flex flex-wrap gap-2" aria-label="Dashboard view">
        {adminViews.map((item) => (
          <Button
            asChild
            key={item.id}
            variant={view === item.id ? "default" : "outline"}
          >
            <Link
              to="/admin"
              search={{ view: item.id, status, period, sort }}
              aria-current={view === item.id ? "page" : undefined}
            >
              {item.label}
            </Link>
          </Button>
        ))}
      </nav>
      {view === "overview" && (
        <OverviewPanel
          userId={user.id}
          period={period}
          sort={sort}
          onChange={changeRankings}
        />
      )}
      {view === "users" && (
        <AdminUserRankings
          userId={user.id}
          period={period}
          sort={sort}
          full
          onChange={changeRankings}
        />
      )}
      {view === "bins" && <AdminBinCatalogue userId={user.id} />}
      {view === "approvals" && (
        <AdminApprovals
          tab={status}
          setTab={(next) =>
            void navigate({ search: { view: "approvals", status: next } })
          }
        />
      )}
      {view === "push" && <PushSend />}
    </div>
  );
}

function OverviewPanel({
  userId,
  period,
  sort,
  onChange,
}: {
  userId: string;
  period: BinboardPeriod;
  sort: BinfluencersSort;
  onChange: (period: BinboardPeriod, sort: BinfluencersSort) => void;
}) {
  const [metric, setMetric] = useState<Metric>("daily");
  const [history, setHistory] = useState(false);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const [activeDay, setActiveDay] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["admin-overview", userId],
    refetchInterval: 60_000,
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("onlybins_admin_overview")
        .abortSignal(signal);
      if (error) throw error;
      return data as unknown as Overview;
    },
  });

  if (query.isPending) return <Loading label="Loading admin statistics…" />;
  if (query.isError && (query.error as { code?: string }).code === "42501") {
    return (
      <ErrorState message="This area is for OnlyBins administrators only." />
    );
  }
  if (query.isError)
    return (
      <ErrorState
        message="Could not load admin statistics."
        onRetry={() => void query.refetch()}
      />
    );
  const stats = query.data;
  const selected = stats.series.find((day) => day.day === activeDay);
  const chartLabel = (day: Day) =>
    `${date.format(new Date(day.day))} · ${
      metric === "loves"
        ? `${number.format(day.loves)} Loves · ${number.format(day.passes)} Passes`
        : `${metrics[metric]} ${number.format(day[metric])}`
    }`;
  const leader = stats.weeklyBins[0];
  const minutesRemaining = Math.max(
    0,
    Math.ceil((Date.parse(stats.weekEnds) - now) / 60_000),
  );
  const timeRemaining =
    minutesRemaining === 0
      ? "Updating standings…"
      : minutesRemaining >= 1440
        ? Math.floor(minutesRemaining / 1440) +
          "d " +
          Math.floor((minutesRemaining % 1440) / 60) +
          "h left"
        : Math.floor(minutesRemaining / 60) +
          "h " +
          (minutesRemaining % 60) +
          "m left";
  const last = stats.series.at(-1);
  const ceiling = Math.max(
    1,
    ...stats.series.map((day) =>
      metric === "loves" ? day.loves + day.passes : day[metric],
    ),
  );

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Registered accounts", value: stats.registered },
          { label: "Active in the last 7 days", value: last?.weekly ?? 0 },
          { label: "Published bins", value: stats.published },
          { label: "Votes recorded", value: stats.votes },
        ].map(({ label, value }) => (
          <div className="rounded-2xl border bg-card p-4" key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-bold tabular-nums">
              {number.format(value)}
            </dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Community activity">
          <div
            className="mb-3 flex flex-wrap gap-2"
            role="group"
            aria-label="Activity measure"
          >
            {(Object.keys(metrics) as Metric[]).map((key) => (
              <Button
                key={key}
                size="sm"
                variant={metric === key ? "default" : "outline"}
                aria-pressed={metric === key}
                onClick={() => setMetric(key)}
              >
                {metrics[key]}
              </Button>
            ))}
          </div>
          <div
            className="relative flex h-40 items-end gap-px border-b"
            role="group"
            aria-label="Daily chart values"
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") setActiveDay(null);
            }}
          >
            {selected && (
              <div
                role="tooltip"
                className="pointer-events-none absolute inset-x-0 top-0 z-10 rounded-md border bg-popover px-2 py-1 text-sm text-popover-foreground shadow"
              >
                {chartLabel(selected)}
              </div>
            )}
            {stats.series.map((day) => (
              <button
                type="button"
                key={day.day}
                aria-label={chartLabel(day)}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") setActiveDay(day.day);
                }}
                onFocus={() => setActiveDay(day.day)}
                onBlur={() => setActiveDay(null)}
                onClick={() => setActiveDay(day.day)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setActiveDay(null);
                }}
                className="flex h-full min-w-0 flex-1 flex-col-reverse hover:bg-muted focus-visible:outline focus-visible:outline-primary"
              >
                <div
                  className="rounded-t-sm bg-primary"
                  style={{ height: (day[metric] / ceiling) * 100 + "%" }}
                />
                {metric === "loves" && (
                  <div
                    className="rounded-t-sm bg-violet-600"
                    style={{ height: (day.passes / ceiling) * 100 + "%" }}
                  />
                )}
              </button>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-muted-foreground">
            {stats.series[0] && (
              <span>{date.format(new Date(stats.series[0].day))}</span>
            )}
            {last && <span>{date.format(new Date(last.day))}</span>}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {metric === "loves"
              ? "Pink shows Loves. Purple shows Passes."
              : "Dates use UK time. Today is still in progress."}
            {["daily", "weekly", "monthly"].includes(metric) &&
              " Active means a unique account with a retained vote or submission. Weekly and monthly use rolling 7- and 30-day windows."}
          </p>
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer">View chart values</summary>
            <ul>
              {stats.series.map((day) => (
                <li key={day.day}>
                  {date.format(new Date(day.day))} ·{" "}
                  {number.format(day[metric])}
                  {metric === "loves" &&
                    " Loves / " + number.format(day.passes) + " Passes"}
                </li>
              ))}
            </ul>
          </details>
        </Panel>
        <Panel title="Bins of the Week">
          <div
            className="mb-3 flex flex-wrap gap-2"
            role="group"
            aria-label="Weekly Binboard view"
          >
            <Button
              size="sm"
              variant={history ? "outline" : "default"}
              aria-pressed={!history}
              onClick={() => setHistory(false)}
            >
              This week
            </Button>
            <Button
              size="sm"
              variant={history ? "default" : "outline"}
              aria-pressed={history}
              onClick={() => setHistory(true)}
            >
              Past winners
            </Button>
          </div>
          {history ? (
            <>
              <p className="mb-2 text-sm text-muted-foreground">
                The past 12 completed weeks, calculated from retained Loves on
                bins that are still published.
              </p>
              {stats.pastWinners.length ? (
                <ul className="grid grid-cols-2 gap-2">
                  {stats.pastWinners.map((bin) => (
                    <li key={bin.week}>
                      <Link
                        to="/bin/$id"
                        params={{ id: bin.id }}
                        className="block rounded-xl border p-2"
                      >
                        <img
                          alt=""
                          loading="lazy"
                          width="160"
                          height="100"
                          className="mb-2 aspect-video w-full rounded-lg object-cover"
                          src={
                            "/api/public/bin-photo/" +
                            encodeURIComponent(bin.id) +
                            "?size=thumbnail"
                          }
                        />
                        <span className="block text-xs text-muted-foreground">
                          Week of {date.format(new Date(bin.week))}
                        </span>
                        <strong className="block break-words">
                          {bin.title}
                        </strong>
                        <span className="block break-words text-sm">
                          {bin.uploader} · {number.format(bin.loves)}{" "}
                          {bin.loves === 1 ? "Love" : "Loves"}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No past winners in the retained data.</p>
              )}
            </>
          ) : (
            <>
              <p
                className="mb-2 text-sm text-muted-foreground"
                title="The weekly Binboard closes at Monday 00:00 UTC"
              >
                {timeRemaining}
              </p>
              {leader ? (
                <ol className="space-y-2">
                  {stats.weeklyBins.map((bin, index) => (
                    <li key={bin.id}>
                      <Link
                        to="/bin/$id"
                        params={{ id: bin.id }}
                        className={
                          index === 0
                            ? "flex items-center gap-3 rounded-xl bg-primary/10 p-3"
                            : "flex items-center gap-3 border-b py-2"
                        }
                      >
                        {index === 0 && (
                          <img
                            alt=""
                            width="96"
                            height="96"
                            className="h-20 w-20 rounded-lg object-cover"
                            src={
                              "/api/public/bin-photo/" +
                              encodeURIComponent(bin.id) +
                              "?size=thumbnail"
                            }
                          />
                        )}
                        <span className="min-w-0 flex-1 break-words">
                          {bin.rank}. {bin.title}
                        </span>
                        <span className="text-right text-sm">
                          <strong>
                            {number.format(bin.loves)}{" "}
                            {bin.loves === 1 ? "Love" : "Loves"}
                          </strong>
                          {leader.loves > bin.loves && (
                            <span className="block text-muted-foreground">
                              {leader.loves - bin.loves} behind
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>No Loves recorded on the weekly Binboard yet.</p>
              )}
            </>
          )}
          <Link
            to="/binboard"
            search={{ period: "weekly" }}
            className="mt-3 inline-block text-primary underline"
          >
            Open the weekly Binboard
          </Link>
        </Panel>
        <AdminWeeklyBinfluencer userId={userId} />
        <AdminUserRankings
          userId={userId}
          period={period}
          sort={sort}
          full={false}
          onChange={onChange}
        />
        <Panel title="Needs attention">
          <ul className="space-y-2">
            <li>
              <Link
                to="/admin"
                search={{ view: "approvals", status: "pending" }}
                className="text-primary underline"
              >
                Bins awaiting moderation ({number.format(stats.pending)})
              </Link>
            </li>
            {["support", "hello"].map((alias) => (
              <li key={alias}>
                <a
                  className="text-primary underline"
                  href={
                    "https://mail.google.com/mail/u/0/#search/" +
                    encodeURIComponent("to:" + alias + "@onlybins.app")
                  }
                >
                  {alias}@onlybins.app in Gmail
                </a>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
