import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "./ui/button";
import { engagementRpc, type Battle } from "@/lib/engagement";
import { supabase } from "@/integrations/supabase/client";

type AdminData = {
  cadence: string;
  battles: Battle[];
  log: { id: number; action: string; occurred_at: string }[];
};
const uk = (t: string) => new Date(t).toLocaleString("en-GB", { timeZone: "Europe/London" });
export function BattleAdmin() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["battle-admin"],
    queryFn: () => engagementRpc<AdminData>("ob_battle_manage", { p_action: "list" }),
  });
  const bins = useQuery({
    queryKey: ["battle-admin-bins"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bins")
        .select("id,title,city")
        .eq("moderation_status", "approved")
        .order("title");
      if (error) throw error;
      return data;
    },
  });
  const [selected, setSelected] = useState<Battle | null>(null);
  const [left, setLeft] = useState(""),
    [right, setRight] = useState("");
  const [start, setStart] = useState(""),
    [end, setEnd] = useState("");
  // UTC is explicit in the input so a repeated clock hour never makes a manual schedule ambiguous.
  function edit(b: Battle | null) {
    setSelected(b);
    setLeft(b?.sides[0]?.id ?? "");
    setRight(b?.sides[1]?.id ?? "");
    setStart(b ? new Date(b.start).toISOString().slice(0, 16) : "");
    setEnd(b ? new Date(b.end).toISOString().slice(0, 16) : "");
  }
  const save = useMutation({
    mutationFn: (args: Record<string, unknown>) =>
      engagementRpc<AdminData>("ob_battle_manage", args),
    onSuccess: (data) => {
      qc.setQueryData(["battle-admin"], data);
      void qc.invalidateQueries({ queryKey: ["current-battle"] });
      edit(null);
    },
  });
  if (q.isPending) return <p>Loading battles…</p>;
  if (q.isError) return <p role="alert">Battle controls unavailable.</p>;
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <h2>Battle management</h2>
      <label className="field">
        Battle frequency
        <select
          value={q.data.cadence}
          disabled={save.isPending}
          onChange={(e) => save.mutate({ p_action: "cadence", p_cadence: e.target.value })}
        >
          <option value="weekly">Weekly</option>
          <option value="daily">Daily</option>
        </select>
      </label>
      <Button
        variant="outline"
        disabled={save.isPending}
        onClick={() => save.mutate({ p_action: "retry" })}
      >
        Retry automatic selection
      </Button>
      {q.data.battles.map((b) => (
        <div key={b.id} className="rounded-xl border p-2">
          <strong>{b.sides.map((s) => s.title).join(" vs ")}</strong>
          <p>
            {uk(b.start)} – {uk(b.end)} UK ·{" "}
            {b.cancelled ? "Cancelled" : b.sides.map((s) => s.votes ?? 0).join(" – ") + " votes"}
          </p>
          {Date.parse(b.end) > Date.now() && !b.cancelled && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => edit(b)}>
                Edit battle
              </Button>
              <Button
                variant="outline"
                disabled={save.isPending}
                onClick={() => {
                  if (window.confirm("Cancel this battle and void its result?"))
                    save.mutate({ p_action: "cancel", p_id: b.id });
                }}
              >
                Cancel battle
              </Button>
            </div>
          )}
        </div>
      ))}
      <form
        className="grid gap-2 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            p_action: "save",
            p_id: selected?.id ?? null,
            p_left: left,
            p_right: right,
            p_start:
              selected && start === new Date(selected.start).toISOString().slice(0, 16)
                ? selected.start
                : new Date(start + "Z").toISOString(),
            p_end: new Date(end + "Z").toISOString(),
          });
        }}
      >
        <h3 className="sm:col-span-2">{selected ? "Edit selected battle" : "Schedule a battle"}</h3>
        {[
          { label: "First bin", v: left, set: setLeft },
          { label: "Second bin", v: right, set: setRight },
        ].map((f) => (
          <label className="field" key={f.label}>
            {f.label}
            <select required value={f.v} onChange={(e) => f.set(e.target.value)}>
              <option value="">Choose a bin</option>
              {bins.data?.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} · {b.city}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label className="field">
          Opens (UTC)
          <input
            type="datetime-local"
            required
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label className="field">
          Closes (UTC)
          <input
            type="datetime-local"
            required
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        <Button disabled={save.isPending || !left || left === right}>Save battle</Button>
        {selected && (
          <Button type="button" variant="outline" onClick={() => edit(null)}>
            Discard edits
          </Button>
        )}
      </form>
      {save.isError && <p role="alert">{save.error.message}</p>}
      <details>
        <summary>Scheduling and selection log</summary>
        {q.data.log.map((l) => (
          <p key={l.id}>
            {uk(l.occurred_at)} · {l.action}
          </p>
        ))}
      </details>
    </section>
  );
}
