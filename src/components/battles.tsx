import { useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { Button } from "./ui/button";
import { engagementRpc, outcome, type Battle } from "@/lib/engagement";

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
      <summary className="cursor-pointer font-semibold">Historical Weekly Bin Battles</summary>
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
      engagementRpc<{ eligible: number; battles: number; weekly: number } | null>(
        "ob_bin_honours",
        { p_bin: id },
      ),
  });
  if (!q.data || (!q.data.eligible && !q.data.battles && !q.data.weekly)) return null;
  return (
    <div className="mt-2 flex items-center gap-2 text-sm font-bold">
      <Trophy size={17} />
      {[
        q.data.eligible > 0 && "Most Eligible Bin × " + q.data.eligible,
        q.data.battles > 0 && "Historical Battle Champion × " + q.data.battles,
        q.data.weekly > 0 && "Bin of the Week × " + q.data.weekly,
      ]
        .filter(Boolean)
        .join(" · ")}
    </div>
  );
}
