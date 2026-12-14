import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Trophy } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "./ui/button";
import { engagementRpc, outcome, remaining, type Battle } from "@/lib/engagement";

function Totals({ battle }: { battle: Battle }) {
  const total = battle.sides.reduce((n, s) => n + (s.votes ?? 0), 0);
  const leftPercent = total ? Math.round((100 * (battle.sides[0]?.votes ?? 0)) / total) : 0;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {battle.sides.map((s, i) => (
        <span key={i}>
          {s.title} <strong>{total ? (i === 0 ? leftPercent : 100 - leftPercent) : 0}%</strong> (
          {s.votes})
        </span>
      ))}
    </div>
  );
}
export function BattleBanner({ dedicated = false }: { dedicated?: boolean } = {}) {
  const { user, ready } = useAuth();
  const qc = useQueryClient();
  const key = ["current-battle", user?.id ?? "guest"];
  const query = useQuery({
    queryKey: key,
    queryFn: () => engagementRpc<Battle | null>("ob_battle_current"),
    enabled: ready,
    refetchInterval: 60000,
  });
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);
  const vote = useMutation({
    mutationFn: ({ battle, bin }: { battle: string; bin: string }) =>
      engagementRpc<boolean>("ob_battle_vote", { p_battle: battle, p_bin: bin }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["current-battle"] }),
  });
  const b = query.data;
  if (query.isError)
    return (
      <p className="mb-3 text-sm">
        Battle unavailable.{" "}
        <button className="underline" onClick={() => void query.refetch()}>
          Try again
        </button>
      </p>
    );
  if (!b) {
    if (!dedicated) return null;
    return (
      <p className="mb-4" role="status">
        {!ready || query.isPending
          ? "Finding this week’s match…"
          : "Between dates. The next Bin Battle will appear here."}
      </p>
    );
  }
  const title = (b.cadence === "daily" ? "Daily" : "Weekly") + " Bin Battle";
  const closed = Date.parse(b.end) <= now;
  return (
    <section
      id="battle"
      className="mb-5 rounded-2xl border border-primary/60 bg-card p-3 sm:p-4"
      aria-label={title}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold">
          <Heart size={18} className="text-primary" />
          {title}
        </h2>
        <small>{remaining(b.end, now)}</small>
      </div>
      {b.cancelled ? (
        <p>This date’s been called off. Catch the next match here.</p>
      ) : b.choice && !dedicated ? (
        <div role="status">
          <Totals battle={b} />
        </div>
      ) : (
        <>
          {b.choice ? (
            <div role="status" className="my-2">
              <Totals battle={b} />
            </div>
          ) : (
            <p className="my-2 text-sm">
              Two bins are fighting for your affection. Who’s your type?
            </p>
          )}
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 sm:gap-x-4">
            {b.sides.map((side, index) => (
              <div key={index} className="row-span-4 grid min-w-0 grid-rows-subgrid">
                {side.id && (
                  <Link to="/bin/$id" params={{ id: side.id }} aria-label={"View " + side.title}>
                    <img
                      className="h-[clamp(12rem,48vw,26rem)] w-full rounded-lg bg-muted object-contain"
                      src={"/api/public/bin-photo/" + side.id}
                      alt={side.title}
                    />
                  </Link>
                )}
                <strong className="row-start-2 break-words">{side.title}</strong>
                <small className="row-start-3">
                  {[side.city, side.country].filter(Boolean).join(", ")}
                </small>
                {b.choice === side.id && b.choice && <p className="text-sm font-bold">Your pick</p>}
                {!b.choice && user?.email_confirmed_at && side.id && (
                  <Button
                    className="mt-1 w-full"
                    disabled={vote.isPending || closed}
                    onClick={() => vote.mutate({ battle: b.id, bin: side.id! })}
                  >
                    Vote<span className="sr-only"> for {side.title}</span>
                  </Button>
                )}
              </div>
            ))}
          </div>
          {!user ? (
            <Link className="mt-2 inline-block underline" to="/auth">
              Sign in to vote
            </Link>
          ) : (
            !user.email_confirmed_at && (
              <Link className="underline" to="/my-onlybins">
                Verify your email to vote
              </Link>
            )
          )}
          {vote.isError && <p role="alert">{vote.error.message}</p>}
        </>
      )}
    </section>
  );
}
export function BattleArchive() {
  const [open, setOpen] = useState(false);
  const history = useInfiniteQuery({
    queryKey: ["battle-history"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      engagementRpc<Battle[]>("ob_battle_history", { p_before: pageParam }),
    enabled: open,
    getNextPageParam: (page) => (page.length === 24 ? page.at(-1)?.start : undefined),
  });
  return (
    <details
      className="mb-5 rounded-xl border bg-card p-3"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">Bin Battle results</summary>
      {history.isError ? (
        <p>
          Results unavailable. <button onClick={() => void history.refetch()}>Try again</button>
        </p>
      ) : history.data?.pages.flat().length === 0 ? (
        <p>The first results arrive when voting closes.</p>
      ) : (
        history.data?.pages.flat().map((b) => (
          <article key={b.id} className="mt-3 border-t pt-2">
            <small>
              {new Date(b.start).toLocaleDateString("en-GB", { timeZone: "Europe/London" })}
            </small>
            <h3>{outcome(b)}</h3>
            {!b.cancelled && <Totals battle={b} />}
          </article>
        ))
      )}
      {history.hasNextPage && (
        <Button onClick={() => void history.fetchNextPage()}>Older battles</Button>
      )}
    </details>
  );
}
export function BinHonours({ id }: { id: string }) {
  const q = useQuery({
    queryKey: ["bin-honours", id],
    queryFn: () =>
      engagementRpc<{ battles: number; weekly: number } | null>("ob_bin_honours", { p_bin: id }),
  });
  if (!q.data || (!q.data.battles && !q.data.weekly)) return null;
  return (
    <div className="mt-2 flex items-center gap-2 text-sm font-bold">
      <Trophy size={17} />
      {[
        q.data.battles > 0 && "Battle Champion × " + q.data.battles,
        q.data.weekly > 0 && "Bin of the Week × " + q.data.weekly,
      ]
        .filter(Boolean)
        .join(" · ")}
    </div>
  );
}
