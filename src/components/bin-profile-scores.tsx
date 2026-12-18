import { Heart, HeartHandshake, X } from "lucide-react";
import { AnimatedScore } from "@/components/animated-score";
import { useScoreGroup } from "@/hooks/use-score-motion";
import type { BinScores } from "@/lib/bin-scores";

export function BinProfileScores({
  id,
  scores,
  revision,
  settled,
}: {
  id: string;
  scores: BinScores | null;
  revision: number;
  settled: boolean;
}) {
  const ref = useScoreGroup<HTMLDListElement>(
    "bin-profile",
    revision,
    settled && !!scores,
    false,
    "all",
    true,
  );
  if (!scores) return null;
  return (
    <section className="mt-4" aria-label="All-time bin scores">
      <h2 className="mb-2 text-sm font-medium text-muted-foreground">All-time scores</h2>
      <dl ref={ref} className="grid grid-cols-3 gap-2">
        {[
          { key: "loves", label: "Loves", value: scores.loves, Icon: Heart },
          { key: "passes", label: "Passes", value: scores.passes, Icon: X },
          {
            key: "datingWins",
            label: "Dating wins",
            value: scores.datingWins,
            Icon: HeartHandshake,
          },
        ].map(({ key, label, value, Icon }) => (
          <div key={key} className="min-w-0 rounded-xl border bg-card p-2 text-center sm:p-3">
            <dt className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
              <Icon size={18} className="text-primary" aria-hidden="true" />
              {label}
            </dt>
            <dd className="mt-1 break-words text-xl font-bold">
              <AnimatedScore id={id + ":" + key} value={value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
