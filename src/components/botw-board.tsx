import { PhotoImage } from "@/components/photo-image";
import { AnimatedScore } from "@/components/animated-score";
import { useRankingMotion } from "@/hooks/use-ranking-motion";
import { BinProfileLink } from "@/components/bin-profile-link";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { engagementRpc } from "@/lib/engagement";
import { RankingSkeleton } from "./page-skeletons";

type BinSummary = { id: string | null; title: string; city: string | null; country: string | null };
type CurrentRow = BinSummary & {
  id: string;
  rank: number;
  score: number;
  loves: number;
  wins: number;
  supporters: number;
  appearances: number;
};
type CurrentBoard = { week: string; ends: string; rows: CurrentRow[] };
type PastWeek = {
  week: string;
  ends: string;
  score: number;
  scoring: "discover" | "combined";
  bins: BinSummary[];
};

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function weekRange(week: string, ends: string) {
  return date.formatRange(new Date(week + "T00:00:00Z"), new Date(ends + "T00:00:00Z"));
}

function BinPhoto({ bin }: { bin: BinSummary }) {
  return bin.id ? (
    <PhotoImage
      src={"/api/public/bin-photo/" + encodeURIComponent(bin.id) + "?size=thumbnail"}
      alt=""
      loading="lazy"
      decoding="async"
    />
  ) : (
    <div className="rank-photo-placeholder">
      <Trophy aria-label="Photo unavailable" />
    </div>
  );
}

function BinName({ bin }: { bin: BinSummary }) {
  return (
    <div className="min-w-0">
      <h2>{bin.title}</h2>
      {(bin.city || bin.country) && (
        <p className="flex items-center gap-1">
          <MapPin size={12} className="shrink-0" />
          {[bin.city, bin.country].filter(Boolean).join(", ")}
        </p>
      )}
    </div>
  );
}

export function BotwCurrent({ compact = false }: { compact?: boolean }) {
  const query = useQuery({
    queryKey: ["botw-current"],
    queryFn: () => engagementRpc<CurrentBoard>("ob_botw_current"),
  });

  const ranking = useRankingMotion(
    compact ? "admin:botw:current" : "botw:current",
    query.data?.week ?? "",
    (compact ? query.data?.rows.slice(0, 5) : query.data?.rows)?.map((bin) => bin.id),
    query.isSuccess && !query.isFetching,
    compact,
    query.dataUpdatedAt,
  );
  if (query.isPending)
    return <RankingSkeleton label="Finding this week’s favourites…" preamble compact={compact} />;
  if (query.isError)
    return (
      <p role="alert">
        Couldn’t load the weekly rankings.{" "}
        <button className="underline" onClick={() => void query.refetch()}>
          Try again
        </button>
      </p>
    );
  const { week, ends, rows } = query.data;

  return (
    <section className="ob-content-reveal" aria-label="Current Bin of the Week rankings">
      <p className="mb-2 font-medium">{weekRange(week, ends)}</p>
      {!compact && (
        <details className="mb-4">
          <summary>How we crown Bin of the Week</summary>
          <p className="text-sm text-muted-foreground">
            Every Discover Love earns 2 points and every Speed Dating win earns 1. Passes and losses
            earn nothing. Ties favour more individual admirers, then a better dating win rate if all
            tied bins have been on a date. If they’re still inseparable, they share the crown. Weeks
            close on Monday at 00:00 UTC.
          </p>
        </details>
      )}
      {rows.length && compact ? (
        <ol ref={ranking} className="space-y-2">
          {rows.slice(0, 5).map((bin) => (
            <li key={bin.id} data-ranking-id={bin.id}>
              <BinProfileLink
                source="botw-compact"
                to="/bin/$id"
                params={{ id: bin.id }}
                className={
                  bin.rank === 1
                    ? "flex items-center gap-3 rounded-xl bg-primary/10 p-3"
                    : "flex items-center gap-3 border-b py-2"
                }
              >
                <span className="min-w-0 flex-1 break-words">
                  {bin.rank}. {bin.title}
                </span>
                <span className="text-right text-sm">
                  <strong>
                    <AnimatedScore id="points" value={bin.score} />{" "}
                    {bin.score === 1 ? "point" : "points"}
                  </strong>
                  <span className="block text-muted-foreground">
                    <AnimatedScore id="loves" value={bin.loves} /> loves ·{" "}
                    <AnimatedScore id="wins" value={bin.wins} /> wins
                  </span>
                </span>
              </BinProfileLink>
            </li>
          ))}
        </ol>
      ) : rows.length ? (
        <ol ref={ranking} className="binboard-list">
          {rows.map((bin) => (
            <li key={bin.id} data-ranking-id={bin.id}>
              <BinProfileLink
                source="botw-current"
                to="/bin/$id"
                params={{ id: bin.id }}
                className="rank-row binboard-row"
              >
                <span className="rank-number" aria-label={`Rank ${bin.rank}`}>
                  {bin.rank}
                </span>
                <BinPhoto bin={bin} />
                <div className="min-w-0">
                  <BinName bin={bin} />
                  <p>
                    <AnimatedScore id="loves" value={bin.loves} />{" "}
                    {bin.loves === 1 ? "Love" : "Loves"} ·{" "}
                    <AnimatedScore id="wins" value={bin.wins} />{" "}
                    {bin.wins === 1 ? "date won" : "dates won"}
                  </p>
                </div>
                <span className="binboard-loves">
                  <Trophy size={16} className="text-primary" />
                  <strong>
                    <AnimatedScore id="points" value={bin.score} />
                  </strong>
                  <span>{bin.score === 1 ? "Point" : "Points"}</span>
                </span>
              </BinProfileLink>
            </li>
          ))}
        </ol>
      ) : (
        <div className="empty-state">
          <Trophy size={45} className="text-secondary" />
          <h2>The crown is up for grabs.</h2>
          <p>No bins have earned points this week. Fancy making the first move?</p>
          <Button asChild>
            <Link to="/speed-dating">Go Speed Dating</Link>
          </Button>
        </div>
      )}
    </section>
  );
}

export function BotwHistory() {
  const query = useQuery({
    queryKey: ["botw-history"],
    queryFn: () => engagementRpc<PastWeek[]>("ob_botw_history"),
  });

  if (query.isPending) return <RankingSkeleton label="Meeting the former flames…" preamble />;
  if (query.isError)
    return (
      <p role="alert">
        Couldn’t load the past winners.{" "}
        <button className="underline" onClick={() => void query.refetch()}>
          Try again
        </button>
      </p>
    );

  return (
    <section className="ob-content-reveal" aria-label="Past Bin of the Week winners">
      {query.data.length ? (
        <div className="space-y-5">
          {query.data.map((week) => (
            <section key={week.week} aria-label={weekRange(week.week, week.ends)}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">{weekRange(week.week, week.ends)}</h2>
                {week.bins.length > 1 && (
                  <span className="text-sm text-primary">Joint winners</span>
                )}
              </div>
              <ul className="binboard-list">
                {week.bins.map((bin, i) => {
                  const contents = (
                    <>
                      <Trophy size={22} className="text-primary" aria-label="Winner" />
                      <BinPhoto bin={bin} />
                      <BinName bin={bin} />
                      <span className="binboard-loves">
                        <strong>{week.score.toLocaleString("en-GB")}</strong>
                        <span>
                          {week.scoring === "discover"
                            ? week.score === 1
                              ? "Love"
                              : "Loves"
                            : week.score === 1
                              ? "Point"
                              : "Points"}
                        </span>
                      </span>
                    </>
                  );
                  return (
                    <li key={bin.id ?? i}>
                      {bin.id ? (
                        <BinProfileLink
                          source={`botw-history-${week.week}`}
                          to="/bin/$id"
                          params={{ id: bin.id }}
                          className="rank-row binboard-row"
                        >
                          {contents}
                        </BinProfileLink>
                      ) : (
                        <div className="rank-row binboard-row">{contents}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Trophy size={45} className="text-secondary" />
          <h2>No past winners yet.</h2>
          <p>Come back after the first weekly competition closes.</p>
        </div>
      )}
    </section>
  );
}
