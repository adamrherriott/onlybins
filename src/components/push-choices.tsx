import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { engagementRpc } from "@/lib/engagement";
import { Button } from "./ui/button";

type Settings = {
  categories: string[];
  frequency: string;
  quiet_start: string | null;
  quiet_end: string | null;
  zone: string;
};
type Options = {
  options: { key: string; label: string; description: string }[];
  settings: Settings | null;
};
export function PushChoices({ userId }: { userId: string }) {
  const q = useQuery({
    queryKey: ["push-choices", userId],
    queryFn: () => engagementRpc<Options>("ob_preferences"),
  });
  if (q.isPending) return <p>Loading notification choices…</p>;
  if (q.isError)
    return (
      <p role="alert">
        Couldn’t load your choices. <button onClick={() => void q.refetch()}>Try again</button>
      </p>
    );
  return <Choices key={userId} data={q.data} userId={userId} />;
}
function Choices({ data, userId }: { data: Options; userId: string }) {
  const p = data.settings,
    qc = useQueryClient();
  const [chosen, choose] = useState<string[]>(p?.categories ?? []),
    [frequency, setFrequency] = useState(p?.frequency ?? "weekly");
  const [quiet, setQuiet] = useState(!!p?.quiet_start),
    [from, setFrom] = useState(p?.quiet_start?.slice(0, 5) ?? "22:00"),
    [to, setTo] = useState(p?.quiet_end?.slice(0, 5) ?? "08:00");
  const [zone, setZone] = useState(
    p?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "Europe/London",
  );
  const [message, setMessage] = useState("");
  const save = useMutation({
    mutationFn: async (action: "all" | "decline" | "custom") => {
      const selected =
        action === "all" ? data.options.map((o) => o.key) : action === "decline" ? [] : chosen;
      await engagementRpc("ob_save_preferences", {
        p_categories: selected,
        p_frequency: frequency,
        p_start: quiet ? from : null,
        p_end: quiet ? to : null,
        p_zone: zone,
        p_action: action,
        p_wording: "phase1-push-v1",
      });
      choose(selected);
      setMessage(
        selected.length
          ? "Your notification choices are saved. Enable push on each device where you want them."
          : "Optional notifications are off.",
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["push-choices", userId] }),
  });
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <h3 className="text-lg font-bold">Can we slide into your notifications?</h3>
      <p className="text-sm">
        Choose which push messages OnlyBins can send you. You can use everything here with all of
        them switched off. Change your choices here any time.
      </p>
      <fieldset disabled={save.isPending} className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Optional push categories</legend>
        {data.options.map((o) => (
          <label className="flex items-start gap-2" key={o.key}>
            <input
              type="checkbox"
              className="mt-1"
              checked={chosen.includes(o.key)}
              onChange={(e) =>
                choose(e.target.checked ? [...chosen, o.key] : chosen.filter((k) => k !== o.key))
              }
            />
            <span>
              <strong>{o.label}</strong>
              <small className="block">{o.description}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="field">
        Summary frequency
        <select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
        </select>
      </label>
      <label>
        <input type="checkbox" checked={quiet} onChange={(e) => setQuiet(e.target.checked)} /> Quiet
        hours
      </label>
      {quiet && (
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="field">
            From
            <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className="field">
            Until
            <input type="time" value={to} onChange={(e) => setTo(e.target.value)} />
          </label>
          <label className="field">
            Time zone
            <input value={zone} onChange={(e) => setZone(e.target.value)} />
          </label>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button disabled={save.isPending} onClick={() => save.mutate("custom")}>
          Save my choices
        </Button>
        <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate("all")}>
          Accept all listed categories
        </Button>
        <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate("decline")}>
          Decline all
        </Button>
      </div>
      <p className="text-sm" role="status">
        {save.isError ? save.error.message : message || "You can leave this page and decide later."}
      </p>
    </section>
  );
}
