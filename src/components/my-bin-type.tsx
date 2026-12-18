import { AnimatedScore } from "@/components/animated-score";
import { useScoreGroup } from "@/hooks/use-score-motion";
import { useCallback, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { HeartHandshake, Heart, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState, Loading } from "@/components/onlybins";
import { SocialCardSharing } from "@/components/achievement-sharing";
import { generateSocialCard } from "@/lib/achievement-card";
import {
  analyseBinType,
  binTypeCaption,
  UNLOCK_VOTES,
  CATEGORY_MIN,
  personalities,
  type BinTypeEvidence,
  type PersonalityKey,
} from "@/lib/bin-type";
import { engagementRpc } from "@/lib/engagement";

function PersonalityCard({ type, username }: { type: PersonalityKey; username: string }) {
  const artwork = useRef<SVGSVGElement>(null);
  const personality = personalities[type];
  const generate = useCallback(() => {
    if (!artwork.current) return Promise.reject(new Error("Artwork unavailable."));
    return generateSocialCard(
      { slug: "bin-type-" + type, ...personality },
      username,
      artwork.current,
      "MY BIN TYPE",
      "Tastes change. So does your bin type.",
    );
  }, [type, personality, username]);
  return (
    <div className="space-y-3 rounded-2xl border bg-accent p-5 text-center sm:p-8">
      <svg
        ref={artwork}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        className="mx-auto h-24 w-24"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="60" height="60" rx="16" fill="#ffe6ef" />
        <HeartHandshake
          x={12}
          y={12}
          width={40}
          height={40}
          color="#30243a"
          fill="#ff8caf"
          strokeWidth={1.4}
        />
      </svg>
      <p className="text-xs font-semibold uppercase tracking-wider">Your bin personality is…</p>
      <h3 className="text-3xl">{personality.name}</h3>
      <p>{personality.description}</p>
      {type !== "exploring" && (
        <SocialCardSharing
          key={type}
          name={personality.name}
          caption={binTypeCaption(type)}
          generate={generate}
          trigger="Share my bin type"
          heading="Show off your bin type"
        />
      )}
    </div>
  );
}

export function MyBinType({ userId, username }: { userId: string; username: string }) {
  const query = useQuery({
    queryKey: ["my-bin-type", userId],
    queryFn: () => engagementRpc<BinTypeEvidence>("ob_my_bin_type"),
    staleTime: 0,
    gcTime: 0,
  });
  const scores = useScoreGroup<HTMLElement>(
    "my:bin-type",
    query.dataUpdatedAt,
    query.isSuccess && !query.isFetching,
    true,
  );
  if (query.isPending) return <Loading label="Finding your bin type…" />;
  if (query.isError)
    return (
      <ErrorState
        message="Couldn’t work out your bin type. Please try again."
        onRetry={() => void query.refetch()}
      />
    );
  const data = query.data;
  const result = analyseBinType(data);
  return (
    <section ref={scores} aria-labelledby="my-bin-type-heading" className="space-y-5">
      <h2 id="my-bin-type-heading" className="text-2xl">
        My Bin Type
      </h2>
      {!result.unlocked ? (
        <div className="space-y-4 rounded-2xl border bg-accent p-5 text-center">
          <LockKeyhole className="mx-auto text-primary" size={44} aria-hidden="true" />
          <h3 className="text-xl">Still playing hard to get?</h3>
          <p>
            We need a little more rubbish romance to work out your type. Cast {result.remaining}{" "}
            more Discover {result.remaining === 1 ? "vote" : "votes"} (Love or Pass) to unlock your
            bin personality.
          </p>
          <progress
            className="achievement-progress w-full"
            value={data.discoverTotal}
            max={UNLOCK_VOTES}
            aria-label="Votes towards unlocking your bin type"
          />
          <p className="text-sm font-medium">
            <AnimatedScore id="discover-total" value={data.discoverTotal} /> / {UNLOCK_VOTES} votes
          </p>
          <Button asChild>
            <Link to="/">Find my next bin crush</Link>
          </Button>
        </div>
      ) : (
        <>
          <PersonalityCard type={result.key} username={username} />
          <p className="rounded-xl bg-accent p-3 text-sm">
            Tastes change, and so does your bin type. Every new Love, Pass and Speed Dating choice
            can help us get to know you better. Your result updates as you keep voting and dating.
          </p>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl border bg-card p-3">
              <strong className="block text-xl">
                <AnimatedScore id="discover-total" value={data.discoverTotal} />
              </strong>
              <span className="text-sm">Discover votes</span>
            </div>
            <div className="rounded-xl border bg-card p-3">
              <strong className="block text-xl">
                <AnimatedScore id="date-total" value={data.dateTotal} />
              </strong>
              <span className="text-sm">Cross-category dates counted</span>
            </div>
          </div>
          <h3 className="text-xl">Your bin attraction profile</h3>
          {result.scores.map((s) => (
            <div key={s.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span>{s.label}</span>
                <strong>
                  {s.sample >= CATEGORY_MIN && s.score !== null ? (
                    <AnimatedScore
                      id={s.key + ":attraction"}
                      value={Math.round(100 * s.score)}
                      suffix="%"
                    />
                  ) : (
                    "Not enough votes yet"
                  )}
                </strong>
              </div>
              <progress
                className="achievement-progress w-full"
                value={s.sample >= CATEGORY_MIN ? (s.score ?? 0) * 100 : 0}
                max={100}
                aria-label={s.label + " attraction score"}
              />
              <p className="text-xs text-muted-foreground">
                {s.loves + s.passes} Discover votes · {s.wins + s.losses} informative dates
              </p>
            </div>
          ))}
          <details className="text-sm text-muted-foreground">
            <summary className="cursor-pointer font-medium">How we work out your type</summary>
            <p className="mt-2">
              Discover Love and Pass votes are the main signal. Speed Dating choices between
              different categories count half as much on each side, because picking one bin doesn’t
              necessarily mean you dislike the other. A category needs at least five weighted votes
              and a 60% attraction score to qualify. If at least 80% of your Discover votes are
              Pass, you’re The Fussy Flirt instead; Speed Dating losses do not count towards that
              threshold. Otherwise, if three or more strong categories are within ten percentage
              points of your favourite, you’re The Binsexual. Only currently approved bins
              contribute. Your results are private unless you choose to share them.
            </p>
          </details>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/">
                <Heart aria-hidden="true" /> Keep swiping
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/speed-dating">Fancy a date?</Link>
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
