import { BattleArchive } from "./battles";
import { NotificationPreview } from "./notification-preview";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import { BadgeIcon } from "./achievements";
import { Button } from "./ui/button";
import { BattleAdmin } from "./battle-admin";
import { engagementRpc } from "@/lib/engagement";
type Dashboard = {
  series: {
    d: string;
    daily: number;
    weekly: number;
    monthly: number;
    new_users: number;
    returning_users: number;
    unlocks: number;
  }[];
  cohorts: { n: number; eligible: number; returned: number }[];
  battles: {
    id: string;
    starts_at: string;
    cancelled: boolean;
    participants: number;
    returning_participants: number;
    eligible: number;
  }[];
  catalogue: {
    slug: string;
    title: string;
    symbol: string;
    goal: number;
    description: string;
    enabled: boolean;
    awards: number;
  }[];
  settings: { transport: boolean; digest_hour: number; closing_hours: number };
  categories: { key: string; enabled: boolean; label: string; description: string }[];
  awards: { username: string; title: string; awarded_at: string; historical: boolean }[];
  deliveries: {
    created_at: string;
    category: string;
    body: string;
    states: string | null;
    expires_at: string;
    processed_at: string | null;
  }[];
  visits: number | null;
  subscriptions: number;
  subscribers: number;
  performance: { accepted: number; attempted: number };
  opens: { opened: number; sent: number };
  withdrawals: number;
  ever_opted: number;
  started: string;
};
const pct = (n: number, d: number) =>
  d ? Math.round((1000 * n) / d) / 10 + "% (" + n + "/" + d + ")" : "No eligible observations";
const dt = (d: string) => new Date(d).toLocaleString("en-GB", { timeZone: "Europe/London" });
const lines = {
  daily: ["Daily active", "#9f1858"],
  weekly: ["7-day active", "#11685c"],
  monthly: ["30-day active", "#51468c"],
  new_users: ["New active", "#9f1858"],
  returning_users: ["Returning active", "#11685c"],
  unlocks: ["New awards", "#9f1858"],
} as const;
export function EngagementAdmin() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["engagement-dashboard"],
    queryFn: () => engagementRpc<Dashboard>("ob_engagement_dashboard"),
  });
  const [graph, setGraph] = useState("activity");
  const control = useMutation({
    mutationFn: (args: Record<string, unknown>) => engagementRpc("ob_engagement_control", args),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["engagement-dashboard"] }),
  });
  if (q.isPending) return <p>Loading engagement…</p>;
  if (q.isError)
    return (
      <p role="alert">
        Engagement unavailable. <button onClick={() => void q.refetch()}>Retry</button>
      </p>
    );
  const d = q.data,
    keys: (keyof typeof lines)[] =
      graph === "activity"
        ? ["daily", "weekly", "monthly"]
        : graph === "returns"
          ? ["new_users", "returning_users"]
          : ["unlocks"];
  return (
    <div className="space-y-5">
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h2>Engagement</h2>
        <p className="text-sm">
          Signed-in activity includes a vote, upload or battle ballot. Recorded visits join this
          measure from {dt(d.started)}. Daily, weekly and monthly count distinct accounts across 1,
          7 and 30 UK calendar days. Today is partial.
        </p>
        <label className="field">
          Chart
          <select value={graph} onChange={(e) => setGraph(e.target.value)}>
            <option value="activity">Active accounts</option>
            <option value="returns">New and returning accounts</option>
            <option value="awards">Badges unlocked</option>
          </select>
        </label>
        <div style={{ height: 245 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={d.series}>
              <XAxis dataKey="d" tickFormatter={(s) => s.slice(5)} />
              <YAxis allowDecimals={false} />
              <ReferenceLine
                x={d.started.slice(0, 10)}
                stroke="#666"
                strokeDasharray="4 3"
                label="Tracking starts"
              />
              <Tooltip />
              <Legend />
              {keys.map((k) => (
                <Line
                  key={k}
                  type="monotone"
                  dataKey={k}
                  name={lines[k][0]}
                  stroke={lines[k][1]}
                  strokeWidth={2}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <details>
          <summary>Chart data and definitions</summary>
          <p>
            New means active on the signup date. Returning means active after signup. Badge counts
            exclude retrospective awards.
          </p>
          <div className="max-h-64 overflow-auto">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  {keys.map((k) => (
                    <th key={k}>{lines[k][0]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.series.map((s) => (
                  <tr key={s.d}>
                    <td>{s.d}</td>
                    {keys.map((k) => (
                      <td key={k}>{s[k]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <h3>Signup retention</h3>
        <p className="text-sm">
          Active exactly this many UK calendar days after signup, among accounts with a complete
          observation day.
        </p>
        <div className="flex flex-wrap gap-4">
          {d.cohorts?.map((c) => (
            <strong key={c.n}>
              D{c.n} · {pct(c.returned, c.eligible)}
            </strong>
          ))}
        </div>
        <p>Visits per visiting member, last 30 days · {d.visits ?? "Awaiting recorded visits"}</p>
        <small>
          A new visit starts on the first interaction of the UK day or after 30 minutes of
          inactivity.
        </small>
        <h3>Battle participation</h3>
        {d.battles.map((b) => (
          <p key={b.id}>
            {dt(b.starts_at)} · {b.cancelled ? "Cancelled" : pct(b.participants, b.eligible)} ·{" "}
            {b.returning_participants} repeat voters
          </p>
        ))}
        <small>
          Denominator is surviving accounts verified by closing time, or now for an open battle.
          Repeat voters participated in an earlier uncancelled battle.
        </small>
      </section>
      <BattleAdmin />
      <BattleArchive />
      <section className="rounded-2xl border bg-card p-4">
        <h2>Achievements</h2>
        <p>Ordered from most to least commonly awarded.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {d.catalogue.map((b) => (
            <label className="flex items-center gap-2 rounded-xl border p-2" key={b.slug}>
              <BadgeIcon badge={b} />
              <span className="grow">
                <strong>{b.title}</strong>
                <small className="block">
                  {b.description} · {b.awards} awards
                </small>
              </span>
              <input
                type="checkbox"
                aria-label={"Enable " + b.title}
                checked={b.enabled}
                disabled={control.isPending}
                onChange={(e) =>
                  control.mutate({ p_action: "badge", p_key: b.slug, p_enabled: e.target.checked })
                }
              />
            </label>
          ))}
        </div>
        <details>
          <summary>Latest 100 individual awards</summary>
          {d.awards.map((a) => (
            <p key={a.username + a.title}>
              @{a.username} · {a.title} · {dt(a.awarded_at)} {a.historical ? "(retrospective)" : ""}
            </p>
          ))}
        </details>
      </section>
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <h2>Automated notifications</h2>
        <p>
          {d.subscriptions} subscribed devices across {d.subscribers} accounts. Automated delivery
          is {d.settings.transport ? "enabled" : "off"}.
        </p>
        <p>
          Push-service acceptance, recent queue ·{" "}
          {pct(d.performance.accepted, d.performance.attempted)}. Signed-in opens per accepted
          recipient message · {pct(d.opens.opened, d.opens.sent)}. Whole-category opt-out since
          tracking began · {pct(d.withdrawals, d.ever_opted)}.
        </p>
        <small>
          Acceptance and open rates use campaigns still in the seven-day delivery log. Opt-out
          counts members who withdrew all optional categories after opting in.
        </small>
        {d.categories.map((c) => (
          <label key={c.key} className="block">
            <input
              type="checkbox"
              checked={c.enabled}
              disabled={control.isPending}
              onChange={(e) =>
                control.mutate({ p_action: "category", p_key: c.key, p_enabled: e.target.checked })
              }
            />{" "}
            {c.label}
          </label>
        ))}
        <form
          className="grid gap-2 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            control.mutate({
              p_action: "schedule",
              p_hour: Number(f.get("hour")),
              p_closing: Number(f.get("closing")),
            });
          }}
        >
          <label className="field">
            Digest hour (member’s time zone)
            <input
              name="hour"
              type="number"
              min="0"
              max="23"
              defaultValue={d.settings.digest_hour}
              required
            />
          </label>
          <label className="field">
            Reminder hours before close
            <input
              name="closing"
              type="number"
              min="1"
              max="23"
              defaultValue={d.settings.closing_hours}
              required
            />
          </label>
          <Button disabled={control.isPending}>Save timings</Button>
        </form>
        <NotificationPreview />
        <details>
          <summary>Delivery log</summary>
          {!d.deliveries.length && <p>No personalised messages planned yet.</p>}
          {d.deliveries.map((m, i) => (
            <p key={i}>
              {dt(m.created_at)} · {m.category} · {m.body} ·{" "}
              {m.states ??
                (Date.parse(m.expires_at) < Date.now()
                  ? "Expired"
                  : m.processed_at
                    ? "Skipped"
                    : "Planned")}
            </p>
          ))}
        </details>
      </section>
      {control.isError && <p role="alert">{control.error.message}</p>}
    </div>
  );
}
