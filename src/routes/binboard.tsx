import { ReadRefreshNotice } from "@/components/read-refresh-notice";
import { PhotoImage } from "@/components/photo-image";
import { AnimatedScore } from "@/components/animated-score";
import { rankingWindow, useRankingMotion } from "@/hooks/use-ranking-motion";
import { BinProfileLink } from "@/components/bin-profile-link";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Heart, MapPin, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState, PageHeading } from "@/components/onlybins";
import { friendlyError, pageHead } from "@/lib/bins";
import { binboardPeriods, parseBinboardSearch } from "@/lib/binboard";
import { binboardQueryOptions } from "@/lib/binboard-query";

import { DateBoard } from "@/components/date-board";
import { BotwCurrent, BotwHistory } from "@/components/botw-board";
import { BoardTabsSkeleton, RankingSkeleton } from "@/components/page-skeletons";
import { SlidingTabs } from "@/components/sliding-tabs";
import type { BinboardPeriod } from "@/lib/binboard";

export const Route = createFileRoute("/binboard")({
  validateSearch: parseBinboardSearch,
  loaderDeps: ({ search }) => ({ period: search.period, board: search.board }),
  loader: async ({ context, deps, cause }) => {
    // Keep controls mounted on tab changes; only initial navigation waits for the ranking.
    if (cause !== "stay" && deps.board === "discover") {
      const options = binboardQueryOptions(deps.period);
      const bins = await context.queryClient.ensureQueryData(options);
      // Seed the browser with the same public results used for the server-rendered page.
      return {
        period: deps.period,
        bins,
        updatedAt: context.queryClient.getQueryState(options.queryKey)?.dataUpdatedAt,
      };
    }
    return undefined;
  },
  head: () =>
    pageHead(
      "The Binboard – most-loved bins",
      "The world’s most-loved bins. Explore weekly, monthly, yearly and all-time OnlyBins rankings and find your next bin crush.",
      { path: "/binboard" },
    ),
  pendingComponent: () => (
    <>
      <PageHeading title="The Binboard" subtitle="Good bins. A whole lot of love." />
      <BoardTabsSkeleton count={3} />
      <BoardTabsSkeleton />
      <RankingSkeleton />
    </>
  ),
  pendingMinMs: 0,
  errorComponent: BinboardError,
  component: Binboard,
});
function BinboardError({ error }: ErrorComponentProps) {
  const router = useRouter();
  return <ErrorState message={friendlyError(error)} onRetry={() => void router.invalidate()} />;
}
function Binboard() {
  const { period, board, view } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <>
      <PageHeading title="The Binboard" subtitle="Good bins. A whole lot of love." />
      <SlidingTabs label="Leaderboard" selected={board}>
        <Button
          className="min-w-0 flex-1 whitespace-normal leading-tight sm:flex-none"
          variant={board === "botw" ? "default" : "outline"}
          aria-pressed={board === "botw"}
          onClick={() => void navigate({ resetScroll: false, search: { period, board: "botw" } })}
        >
          Bin of the Week
        </Button>
        <Button
          className="min-w-0 flex-1 whitespace-normal leading-tight sm:flex-none"
          variant={board === "discover" ? "default" : "outline"}
          aria-pressed={board === "discover"}
          onClick={() =>
            void navigate({ resetScroll: false, search: { period, board: "discover" } })
          }
        >
          Discover loves
        </Button>
        <Button
          className="min-w-0 flex-1 whitespace-normal leading-tight sm:flex-none"
          variant={board === "dating" ? "default" : "outline"}
          aria-pressed={board === "dating"}
          onClick={() => void navigate({ resetScroll: false, search: { period, board: "dating" } })}
        >
          Speed Dating
        </Button>
      </SlidingTabs>
      {board === "botw" ? (
        <>
          <SlidingTabs
            key="botw-view"
            label="Bin of the Week view"
            selected={view ?? "current"}
            className="flex-wrap"
          >
            <Button
              variant={view === "past" ? "outline" : "default"}
              aria-pressed={view !== "past"}
              onClick={() =>
                void navigate({ resetScroll: false, search: { period, board: "botw" } })
              }
            >
              Current Binboard
            </Button>
            <Button
              variant={view === "past" ? "default" : "outline"}
              aria-pressed={view === "past"}
              onClick={() =>
                void navigate({
                  resetScroll: false,
                  search: { period, board: "botw", view: "past" },
                })
              }
            >
              Past winners
            </Button>
          </SlidingTabs>
          {view === "past" ? <BotwHistory /> : <BotwCurrent />}
        </>
      ) : (
        <>
          <SlidingTabs key="period" label="Leaderboard period" selected={period}>
            {binboardPeriods.map((p) => (
              <Button
                key={p.value}
                variant={period === p.value ? "default" : "outline"}
                aria-pressed={period === p.value}
                onClick={() =>
                  void navigate({ resetScroll: false, search: { period: p.value, board } })
                }
              >
                {p.label}
              </Button>
            ))}
          </SlidingTabs>
          {board === "dating" ? <DateBoard period={period} /> : <DiscoverBoard period={period} />}
        </>
      )}
    </>
  );
}
function DiscoverBoard({ period }: { period: BinboardPeriod }) {
  const loaded = Route.useLoaderData();
  const initial = loaded?.period === period ? loaded : undefined;
  const query = useQuery({
    ...binboardQueryOptions(period),
    ...(initial ? { initialData: initial.bins, initialDataUpdatedAt: initial.updatedAt ?? 0 } : {}),
  });
  const ranking = useRankingMotion(
    "discover:" + period,
    rankingWindow(period, new Date(query.dataUpdatedAt || Date.now())),
    query.data?.map((bin) => bin.id),
    query.isSuccess && !query.isFetching,
    false,
    query.dataUpdatedAt,
  );
  if (query.isPending) return <RankingSkeleton />;
  if (!query.data)
    return <ErrorState message={friendlyError(query.error)} onRetry={() => void query.refetch()} />;
  const bins = query.data;
  return (
    <>
      {query.isRefetchError && (
        <ReadRefreshNotice fetching={query.isFetching} onRetry={() => void query.refetch()} />
      )}
      {bins.length ? (
        <ol ref={ranking} className="binboard-list ob-content-reveal" aria-label="Most-loved bins">
          {bins.map((b) => (
            <li key={b.id} data-ranking-id={b.id}>
              <BinProfileLink
                source="discover-board"
                to="/bin/$id"
                params={{ id: b.id }}
                className="rank-row binboard-row"
              >
                <span className="rank-number" aria-label={`Rank ${b.rank}`}>
                  {b.rank}
                </span>
                {b.imageUrl ? (
                  <PhotoImage src={b.imageUrl} alt={b.title} loading="lazy" decoding="async" />
                ) : (
                  <div className="rank-photo-placeholder">
                    <Trophy aria-label="Photo unavailable" />
                  </div>
                )}
                <div className="min-w-0">
                  <h2>{b.title}</h2>
                  <p className="flex gap-1 items-center">
                    <MapPin size={12} />
                    {b.city}, {b.country}
                  </p>
                </div>
                <span className="binboard-loves">
                  <Heart size={16} className="text-primary" />
                  <strong>
                    <AnimatedScore id="loves" value={b.loveCount} />
                  </strong>
                  <span>{b.loveCount === 1 ? "Love" : "Loves"}</span>
                </span>
              </BinProfileLink>
            </li>
          ))}
        </ol>
      ) : (
        <div className="empty-state">
          <Trophy size={45} className="text-secondary" />
          <h2>No Loves yet.</h2>
          <p>
            No approved bins have received a Love {period === "all" ? "yet" : "in this period"}.
          </p>
          <Button asChild>
            <Link to="/">Discover bins</Link>
          </Button>
        </div>
      )}
    </>
  );
}
