import { PhotoImage } from "@/components/photo-image";
import { AnimatedScore } from "@/components/animated-score";
import { rankingWindow, useRankingMotion } from "@/hooks/use-ranking-motion";
import { BinProfileLink } from "@/components/bin-profile-link";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { engagementRpc } from "@/lib/engagement";
import type { BinboardPeriod } from "@/lib/binboard";
import { RankingSkeleton } from "./page-skeletons";

import { type DateRank, successRate } from "@/lib/date-ranks";
export function DateBoard({ period }: { period: BinboardPeriod }) {
  const q = useQuery({
    queryKey: ["date-board", period],
    queryFn: () => engagementRpc<DateRank[]>("ob_date_board", { p_period: period }),
  });
  const ranking = useRankingMotion(
    "dating:" + period,
    rankingWindow(period, new Date(q.dataUpdatedAt || Date.now())),
    q.data?.map((bin) => bin.id),
    q.isSuccess && !q.isFetching,
    false,
    q.dataUpdatedAt,
  );
  return (
    <section aria-label="Speed Dating rankings">
      <details className="mb-4">
        <summary>How the dates stack up</summary>
        <p>
          Three appearances qualify a bin. We give every bin two starting wins and two starting
          losses when calculating its place, so a lucky first date carries less weight. The success
          rate below shows its actual results. Ties favour more appearances, then wins, then bin ID.
          Weekly rankings start on Monday at 00:00 UTC.
        </p>
      </details>
      {q.isPending ? (
        <RankingSkeleton label="Finding the favourites…" />
      ) : q.isError ? (
        <p role="alert">
          Couldn’t load the rankings.{" "}
          <button className="underline" onClick={() => void q.refetch()}>
            Try again
          </button>
        </p>
      ) : q.data.length ? (
        <ol ref={ranking} className="binboard-list ob-content-reveal">
          {q.data.map((b) => (
            <li key={b.id} data-ranking-id={b.id}>
              <BinProfileLink
                source="date-board"
                to="/bin/$id"
                params={{ id: b.id }}
                className="rank-row binboard-row"
              >
                <span
                  className="rank-number"
                  aria-label={b.appearances < 3 ? "Provisional" : "Rank " + b.place}
                >
                  {b.appearances < 3 ? "·" : b.place}
                </span>
                <PhotoImage
                  src={"/api/public/bin-photo/" + b.id + "?size=thumbnail"}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
                <div className="min-w-0">
                  <h2>{b.title}</h2>
                  <p>
                    <AnimatedScore id="wins" value={b.wins} /> won ·{" "}
                    <AnimatedScore id="appearances" value={b.appearances} />{" "}
                    {b.appearances === 1 ? "appearance" : "appearances"}
                  </p>
                  {b.appearances < 3 && <small>Still mingling · provisional</small>}
                </div>
                <strong aria-label={successRate(b.wins, b.appearances) + " success rate"}>
                  {b.appearances ? (
                    <AnimatedScore
                      id="success"
                      value={Math.round((100 * b.wins) / b.appearances)}
                      suffix="%"
                    />
                  ) : (
                    "—"
                  )}
                </strong>
              </BinProfileLink>
            </li>
          ))}
        </ol>
      ) : (
        <div className="empty-state">
          <h2>No dates yet this period.</h2>
          <Link className="underline" to="/speed-dating">
            Make the first move
          </Link>
        </div>
      )}
    </section>
  );
}
