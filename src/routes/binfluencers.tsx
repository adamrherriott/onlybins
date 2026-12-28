import { ReadRefreshNotice } from "@/components/read-refresh-notice";
import { AnimatedScore } from "@/components/animated-score";
import { rankingWindow, useRankingMotion } from "@/hooks/use-ranking-motion";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Crown, Heart, HeartHandshake, Trash2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState, PageHeading } from "@/components/onlybins";
import { ProfileAvatar } from "@/components/profile-avatar";
import { friendlyError, pageHead } from "@/lib/bins";
import { binboardPeriods, parseBinboardPeriod } from "@/lib/binboard";
import {
  binfluencersSorts,
  parseBinfluencersSort,
  type BinfluencersSort,
} from "@/lib/binfluencers";
import { binfluencersQueryOptions } from "@/lib/binfluencers-query";
import "@/lib/binfluencers-layout.css";
import { SlidingTabs } from "@/components/sliding-tabs";
import { BoardTabsSkeleton, RankingSkeleton } from "@/components/page-skeletons";

export const Route = createFileRoute("/binfluencers")({
  validateSearch: (search: Record<string, unknown>) => ({
    period: parseBinboardPeriod(search["period"]),
    sort: parseBinfluencersSort(search["sort"]),
  }),
  loaderDeps: ({ search }) => ({ period: search.period, sort: search.sort }),
  loader: async ({ context, deps, cause }) => {
    // Keep controls mounted on tab changes; only initial navigation waits for the ranking.
    if (cause !== "stay") {
      const options = binfluencersQueryOptions(deps.period, deps.sort);
      const people = await context.queryClient.ensureQueryData(options);
      // Seed the browser with the same public results used for the server-rendered page.
      return {
        ...deps,
        people,
        updatedAt: context.queryClient.getQueryState(options.queryKey)?.dataUpdatedAt,
      };
    }
    return undefined;
  },
  head: () =>
    pageHead(
      "Binfluencers – the bin spotting community",
      "Meet the bin spotters and voters leading OnlyBins. Explore community rankings for uploads, votes and the love their bins receive.",
      { path: "/binfluencers" },
    ),
  pendingComponent: BinfluencersPending,
  pendingMinMs: 0,
  errorComponent: BinfluencersError,
  component: Binfluencers,
});

function BinfluencersPending() {
  const { sort } = Route.useSearch();
  return (
    <>
      <PageHeading
        title="Binfluencers"
        subtitle="Good bins. Great taste. Meet the people finding them."
      />
      <BoardTabsSkeleton />
      <BoardTabsSkeleton columns={2} />
      <RankingSkeleton
        people
        stats={sort === "lover" || sort === "shared" ? 3 : 2}
        preamble
        label="Finding the Binfluencers…"
      />
    </>
  );
}
function BinfluencersError({ error }: ErrorComponentProps) {
  const router = useRouter();
  return <ErrorState message={friendlyError(error)} onRetry={() => void router.invalidate()} />;
}

const descriptions: Record<BinfluencersSort, string> = {
  loves:
    "Ranks users by the Loves their approved bins received during this period. Older bins can still earn new Loves.",
  bins: "Ranks users by the bins they uploaded during this period that are currently approved.",
  shared:
    "Ranks users by votes cast during this period. Discover Loves and Passes each count once, as does every Speed Dating choice.",
  lover:
    "The all-round score: +2 per approved upload, +1 per Discover vote, +2 per Love received, −1 per Pass received, +0.5 per Speed Dating vote and +1 per date won. Votes for your own bins earn no Bin Lover points.",
};

const scoringSummaries: Record<BinfluencersSort, string> = {
  lover: "How we score Bin Lover",
  shared: "How we rank Love Shared",
  loves: "How we rank Most Loved",
  bins: "How we rank Most Bins",
};

function Binfluencers() {
  const { period, sort } = Route.useSearch();
  const navigate = Route.useNavigate();
  const loaded = Route.useLoaderData();
  const initial = loaded?.period === period && loaded.sort === sort ? loaded : undefined;
  const query = useQuery({
    ...binfluencersQueryOptions(period, sort),
    ...(initial
      ? { initialData: initial.people, initialDataUpdatedAt: initial.updatedAt ?? 0 }
      : {}),
  });
  const people = query.data;
  const ranking = useRankingMotion(
    "binfluencers:" + sort + ":" + period,
    rankingWindow(period, new Date(query.dataUpdatedAt || Date.now())),
    people?.map((person) => person.username),
    query.isSuccess && !query.isFetching,
    false,
    query.dataUpdatedAt,
  );
  return (
    <>
      <PageHeading
        title="Binfluencers"
        subtitle="Good bins. Great taste. Meet the people finding them."
      />
      <SlidingTabs label="Leaderboard period" selected={period} className="binfluencers-periods">
        {binboardPeriods.map((option) => (
          <Button
            key={option.value}
            variant={period === option.value ? "default" : "outline"}
            aria-pressed={period === option.value}
            onClick={() =>
              void navigate({ resetScroll: false, search: { period: option.value, sort } })
            }
          >
            {option.label}
          </Button>
        ))}
      </SlidingTabs>
      <SlidingTabs label="Rank Binfluencers by" selected={sort} className="ob-tabs-two-rows">
        {binfluencersSorts.map((option) => (
          <Button
            key={option.value}
            variant={sort === option.value ? "default" : "outline"}
            aria-pressed={sort === option.value}
            onClick={() =>
              void navigate({ resetScroll: false, search: { period, sort: option.value } })
            }
          >
            {option.value === "loves" ? (
              <Heart size={16} />
            ) : option.value === "bins" ? (
              <Trash2 size={16} />
            ) : option.value === "shared" ? (
              <HeartHandshake size={16} />
            ) : (
              <Trophy size={16} />
            )}
            {option.label}
          </Button>
        ))}
      </SlidingTabs>
      <details key={sort} className="mb-4">
        <summary>{scoringSummaries[sort]}</summary>
        <p className="text-sm text-muted-foreground">
          {descriptions[sort]} {period !== "all" ? "Periods use UTC calendar dates." : ""}
        </p>
      </details>
      {people && query.isRefetchError && (
        <ReadRefreshNotice fetching={query.isFetching} onRetry={() => void query.refetch()} />
      )}
      {query.isPending ? (
        <RankingSkeleton
          people
          stats={sort === "lover" || sort === "shared" ? 3 : 2}
          label="Finding the Binfluencers…"
        />
      ) : !people ? (
        <ErrorState message={friendlyError(query.error)} onRetry={() => void query.refetch()} />
      ) : people.length ? (
        <ol
          ref={ranking}
          className="binfluencers-list ob-content-reveal"
          aria-label={binfluencersSorts.find((option) => option.value === sort)?.label}
        >
          {people.map((person) => (
            <li
              key={person.username}
              data-ranking-id={person.username}
              className={`binfluencer-row${sort === "lover" || sort === "shared" ? " binfluencer-row--lover" : ""}`}
            >
              <span className="rank-number" aria-label={"Rank " + person.rank}>
                {person.rank}
              </span>
              <div className="binfluencer-user">
                <ProfileAvatar username={person.username} path={person.avatarPath ?? null} />
                <Link
                  to="/profile/$username"
                  params={{ username: person.username }}
                  className="binfluencer-username"
                >
                  @{person.username}
                </Link>
              </div>
              {sort === "shared" ? (
                <>
                  <span className="binfluencer-stat">
                    <Heart size={15} aria-hidden="true" />
                    <strong>
                      <AnimatedScore id="loved" value={person.votedLoveCount} />
                    </strong>
                    <span>Loved</span>
                  </span>
                  <span className="binfluencer-stat">
                    <HeartHandshake size={15} aria-hidden="true" />
                    <strong>
                      <AnimatedScore id="passed" value={person.votedPassCount} />
                    </strong>
                    <span>Passed</span>
                  </span>
                  <span className="binfluencer-stat">
                    <HeartHandshake size={15} aria-hidden="true" />
                    <strong>
                      <AnimatedScore id="dates" value={person.dateCount} />
                    </strong>
                    <span>Dates</span>
                  </span>
                </>
              ) : sort === "lover" ? (
                <>
                  <span className="binfluencer-stat">
                    <Trash2 size={15} aria-hidden="true" />
                    <strong>
                      <AnimatedScore id="bins" value={person.binCount} />
                    </strong>
                    <span>Bins</span>
                  </span>
                  <span className="binfluencer-stat">
                    <HeartHandshake size={15} aria-hidden="true" />
                    <strong>
                      <AnimatedScore
                        id="votes"
                        value={person.votedLoveCount + person.votedPassCount + person.dateCount}
                      />
                    </strong>
                    <span>Voted</span>
                  </span>
                  <span className="binfluencer-stat">
                    <Trophy size={15} aria-hidden="true" />
                    <strong>
                      <AnimatedScore id="points" value={person.score} digits={1} />
                    </strong>
                    <span>Points</span>
                  </span>
                </>
              ) : (
                <>
                  <span className="binfluencer-stat">
                    <Trash2 size={15} aria-hidden="true" />
                    <strong>
                      <AnimatedScore id="bins" value={person.binCount} />
                    </strong>
                    <span>{person.binCount === 1 ? "Bin" : "Bins"}</span>
                  </span>
                  <span className="binfluencer-stat">
                    <Heart size={15} aria-hidden="true" />
                    <strong>
                      <AnimatedScore id="loves" value={person.loveCount} />
                    </strong>
                    <span>{person.loveCount === 1 ? "Love" : "Loves"}</span>
                  </span>
                </>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <div className="empty-state">
          <Crown size={45} className="text-secondary" />
          <h2>
            {sort === "loves"
              ? "No Loves yet."
              : sort === "bins"
                ? "No approved uploads yet."
                : "No activity yet."}
          </h2>
          <p>
            {sort === "loves"
              ? "No approved bins have received a Love in this period."
              : sort === "bins"
                ? "No bins uploaded in this period are currently approved."
                : "No votes or approved uploads in this period."}
          </p>
          <Button asChild>
            <Link to={sort === "bins" ? "/upload" : "/"}>
              {sort === "bins" ? "Upload a bin" : "Discover bins"}
            </Link>
          </Button>
        </div>
      )}
    </>
  );
}
