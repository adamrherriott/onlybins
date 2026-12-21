import { AnimatedScore } from "@/components/animated-score";
import { useScoreGroup } from "@/hooks/use-score-motion";
import { rankingWindow, useRankingMotion } from "@/hooks/use-ranking-motion";
import { BinProfileLink } from "@/components/bin-profile-link";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ResponsiveContainer, LineChart, Line, Tooltip, Legend, XAxis, YAxis } from "recharts";
import { engagementRpc } from "@/lib/engagement";
import { binboardPeriods, type BinboardPeriod } from "@/lib/binboard";
import { type DateRank } from "@/lib/date-ranks";
import { Button } from "./ui/button";

type DateHistory = {
  token: string;
  cast_at: string;
  username: string | null;
  winner: string;
  winner_name: string | null;
  other_id: string;
  other_name: string | null;
};
type DateWeek = {
  week: string;
  bin: string | null;
  title: string | null;
  username: string | null;
  wins: number;
  appearances: number;
};
type DateReport = {
  limit: number;
  nextLimit: number;
  votes: number;
  missed?: number;
  completed?: number;
  users: number;
  full: number;
  pairs: number;
  series: { day: string; daily: number; weekly: number; monthly: number }[];
  bins: DateRank[];
  history: DateHistory[];
  weeks: DateWeek[];
};
function BinLink({ id, title }: { id: string | null; title: string | null }) {
  return id && title ? (
    <BinProfileLink source="date-admin" className="underline" to="/bin/$id" params={{ id }}>
      {title}
    </BinProfileLink>
  ) : (
    <>Withdrawn bin</>
  );
}
function Member({ name }: { name: string | null }) {
  return name ? (
    <Link className="underline" to="/profile/$username" params={{ username: name }}>
      @{name}
    </Link>
  ) : (
    <>Former member</>
  );
}
export function DateAdmin() {
  const [period, setPeriod] = useState<BinboardPeriod>("all"),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(0);
  const [resultsOpen, setResultsOpen] = useState(false);
  const client = useQueryClient();
  const q = useQuery({
    queryKey: ["date-admin", period, search, page],
    queryFn: () =>
      engagementRpc<DateReport>("ob_date_admin", {
        p_period: period,
        p_search: search,
        p_page: page,
      }),
  });
  const save = useMutation({
    mutationFn: (n: number) => engagementRpc("ob_date_set_allowance", { p_limit: n }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["date-admin"] }),
  });
  const d = q.data;
  const ranking = useRankingMotion<HTMLTableSectionElement>(
    "admin:dating:" + period,
    rankingWindow(period, new Date(q.dataUpdatedAt || Date.now())),
    d?.bins.map((bin) => bin.id),
    resultsOpen && !search && q.isSuccess && !q.isFetching,
    true,
    q.dataUpdatedAt,
  );
  const metricsRef = useScoreGroup<HTMLDListElement>(
    "admin:dating:metrics:" + period,
    q.dataUpdatedAt,
    q.isSuccess && !q.isFetching,
    true,
    rankingWindow(period, new Date(q.dataUpdatedAt || Date.now())),
  );
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4">
      <h2>Speed Dating</h2>
      <div className="flex flex-wrap gap-3">
        <label className="field">
          Period
          <select
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value as BinboardPeriod);
              setPage(0);
            }}
          >
            {binboardPeriods.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(String(new FormData(e.currentTarget).get("term") ?? "").trim());
            setPage(0);
          }}
        >
          <label className="field">
            Bin or username
            <input name="term" type="search" maxLength={100} />
          </label>
          <Button variant="outline">Search</Button>
        </form>
      </div>
      {!d ? (
        <p role="status">{q.isError ? "Couldn’t load Speed Dating results." : "Loading dates…"}</p>
      ) : (
        <>
          <dl ref={metricsRef} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ["Votes cast", d.votes],
              ["Missed dates", d.missed ?? 0],
              ["Completed match-ups", d.completed ?? d.votes],
              ["Participating members", d.users],
              [
                "Dates per participant",
                d.users ? ((d.completed ?? d.votes) / d.users).toFixed(1) : "—",
              ],
              ["Members reaching their daily allowance", d.full],
              ["Available pairings", d.pairs],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm">{k}</dt>
                <dd className="text-xl font-bold">
                  {typeof v === "number" ? <AnimatedScore id={String(k)} value={v} /> : v}
                </dd>
              </div>
            ))}
          </dl>
          <h3>Participating members over the last 30 days</h3>
          <div className="h-60">
            <ResponsiveContainer>
              <LineChart data={d.series}>
                <XAxis dataKey="day" tickFormatter={(s) => String(s).slice(5)} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                {(["daily", "weekly", "monthly"] as const).map((k, i) => (
                  <Line
                    key={k}
                    dataKey={k}
                    name={["Daily", "Rolling 7 days", "Rolling 30 days"][i]!}
                    stroke={["#a91453", "#563463", "#da719b"][i]!}
                    strokeWidth={2}
                    dot={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <details onToggle={(event) => setResultsOpen(event.currentTarget.open)}>
            <summary>Bin results and exposure</summary>
            <div className="overflow-x-auto">
              <table>
                <thead>
                  <tr>
                    {["Bin", "Won", "Lost", "Appearances", "Success"].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody ref={ranking}>
                  {d.bins.map((b) => (
                    <tr key={b.id} data-ranking-id={b.id}>
                      <td>
                        <BinLink id={b.id} title={b.title} />
                      </td>
                      <td>
                        <AnimatedScore id="wins" value={b.wins} />
                      </td>
                      <td>
                        <AnimatedScore id="losses" value={b.appearances - b.wins} />
                      </td>
                      <td>
                        <AnimatedScore id="appearances" value={b.appearances} />
                      </td>
                      <td>
                        {b.appearances ? (
                          <AnimatedScore
                            id="success"
                            value={Math.round((b.wins * 100) / b.appearances)}
                            suffix="%"
                          />
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!d.bins.length && <p>No matching results.</p>}
          </details>
          <details>
            <summary>Individual dates</summary>
            {!d.history.length && <p>No matching dates.</p>}
            {d.history.slice(0, 25).map((h) => (
              <p className="py-1" key={h.token}>
                {new Date(h.cast_at).toLocaleString("en-GB", { timeZone: "Europe/London" })} ·{" "}
                <Member name={h.username} /> picked <BinLink id={h.winner} title={h.winner_name} />{" "}
                over <BinLink id={h.other_id} title={h.other_name} />
              </p>
            ))}
            <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>
              Previous
            </Button>{" "}
            <Button
              variant="outline"
              disabled={d.history.length <= 25}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </details>
          <h3>Most Eligible Bin</h3>
          {!d.weeks.length && <p>The first winner needs three appearances in a completed week.</p>}
          {d.weeks.map((w) => (
            <p key={w.week}>
              Week of {w.week} ·{" "}
              {w.bin ? (
                <>
                  <BinLink id={w.bin} title={w.title} /> · <Member name={w.username} /> · {w.wins}{" "}
                  wins from {w.appearances} dates
                </>
              ) : (
                "No qualifying bin"
              )}
            </p>
          ))}
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(Number(new FormData(e.currentTarget).get("limit")));
            }}
          >
            <label className="field">
              Daily allowance from the next UK midnight
              <input
                name="limit"
                type="number"
                min={1}
                max={100}
                required
                defaultValue={d.nextLimit}
              />
            </label>
            <Button disabled={save.isPending}>Save allowance</Button>
          </form>
          <p role="status">
            Today’s allowance is {d.limit}. Tomorrow’s is {d.nextLimit}.
          </p>
          {save.isError && <p role="alert">{save.error.message}</p>}
        </>
      )}
    </section>
  );
}
