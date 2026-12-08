import { getAdminWeeklyBinfluencer } from "@/lib/admin-users.functions";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getPushCampaign, sendPush } from "@/lib/push.functions";

async function pushAuthHeaders() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sign in again to manage notifications.");
  return { Authorization: `Bearer ${data.session.access_token}` };
}

type Winner = { id: string; title: string; loves: number; week: string };
const winnerDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function PushSend() {
  const { user } = useAuth();
  const [type, setType] = useState<"standard" | "winner" | "binfluencer">(
    "standard",
  );
  const featured = type === "winner";
  const [selectedBinfluencer, setSelectedBinfluencer] = useState<{
    week: string;
    username: string;
    score: number;
  } | null>(null);
  const [winnerKey, setWinnerKey] = useState("");
  const [open, setOpen] = useState(true);
  const client = useQueryClient();
  const [review, setReview] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [path, setPath] = useState<"/" | "/binboard" | "/my-onlybins">("/");
  const [audience, setAudience] = useState<"self" | "subscribers">("self");
  const campaignKey = ["latest-push-campaign"];
  const campaign = useQuery({
    queryKey: campaignKey,
    enabled: open,
    queryFn: async () => getPushCampaign({ headers: await pushAuthHeaders() }),
    refetchInterval: (query) => (query.state.data?.pending ? 5_000 : false),
  });
  const winners = useQuery({
    queryKey: ["push-bin-of-the-week", user?.id],
    enabled: open && featured && !!user,
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("onlybins_admin_overview")
        .abortSignal(signal);
      if (error) throw error;
      return (data as unknown as { pastWinners: Winner[] }).pastWinners;
    },
  });
  const winner = winners.data?.find((item) => item.week === winnerKey);
  const binfluencer = useQuery({
    queryKey: ["admin-weekly-binfluencer", user?.id, true],
    enabled: open && type === "binfluencer" && !!user,
    queryFn: () => getAdminWeeklyBinfluencer({ data: { completed: true } }),
  });
  const needsWinner =
    (featured && !winner) ||
    (type === "binfluencer" &&
      (!selectedBinfluencer ||
        selectedBinfluencer.week !== binfluencer.data?.week ||
        selectedBinfluencer.username !== binfluencer.data?.username ||
        selectedBinfluencer.score !== binfluencer.data?.score));
  const send = useMutation({
    mutationFn: async () => {
      return sendPush({
        data: {
          title,
          body,
          path,
          audience,
          ...(featured && winner ? { binId: winner.id } : {}),
          ...(type === "binfluencer" && selectedBinfluencer
            ? { binfluencer: selectedBinfluencer }
            : {}),
        },
        headers: await pushAuthHeaders(),
      });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: campaignKey }),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (send.isPending || needsWinner) return;
    if (!review) {
      send.reset();
      setReview(true);
      return;
    }
    setReview(false);
    send.mutate();
  }

  return (
    <details
      className="mb-5 rounded-lg border p-4"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">
        Send a push notification
      </summary>
      <form onSubmit={submit} className="mt-3 space-y-3">
        <fieldset disabled={review || send.isPending} className="space-y-3">
          <label className="field">
            Notification type
            <select
              value={type}
              onChange={(event) => {
                setType(event.target.value as typeof type);
                setSelectedBinfluencer(null);
                setWinnerKey("");
              }}
            >
              <option value="standard">Standard</option>
              <option value="winner">Bin of the Week</option>
              <option value="binfluencer">Binfluencer of the Week</option>
            </select>
          </label>
          {featured && (
            <>
              <label className="field">
                Winning bin
                <select
                  value={winnerKey}
                  required
                  onChange={(event) => {
                    const week = event.target.value;
                    setWinnerKey(week);
                    const selected = winners.data?.find(
                      (item) => item.week === week,
                    );
                    if (!selected) return;
                    setTitle("Bin of the Week 🏆");
                    setBody(
                      `The votes are in. ${selected.title} won your hearts with ${selected.loves} ${selected.loves === 1 ? "Love" : "Loves"}. Tap to meet the winner.`,
                    );
                  }}
                >
                  <option value="">Select a completed week</option>
                  {winners.data?.map((item) => (
                    <option key={item.week} value={item.week}>
                      {winnerDate.format(new Date(item.week))} · {item.title}
                    </option>
                  ))}
                </select>
              </label>
              {winners.isPending && <p role="status">Loading past winners…</p>}
              {winners.isError && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void winners.refetch()}
                >
                  Retry loading winners
                </Button>
              )}
              {winners.data?.length === 0 && (
                <p>No past winners are available.</p>
              )}
              {winner && (
                <figure className="space-y-1">
                  <img
                    className="h-28 w-48 rounded-md object-cover"
                    alt={winner.title}
                    src={`/api/public/bin-photo/${encodeURIComponent(winner.id)}?size=thumbnail`}
                  />
                  <figcaption className="text-sm text-muted-foreground">
                    Opens the winning bin’s profile. Photo display varies by
                    device.
                  </figcaption>
                </figure>
              )}
            </>
          )}
          {type === "binfluencer" && (
            <div className="space-y-2">
              {binfluencer.isPending && (
                <p role="status">Loading last week’s winner…</p>
              )}
              {binfluencer.isError && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void binfluencer.refetch()}
                >
                  Retry loading winner
                </Button>
              )}
              {binfluencer.isSuccess && !binfluencer.data && (
                <p>No winner for the last completed week.</p>
              )}
              {binfluencer.data && (
                <>
                  <p>
                    @{binfluencer.data.username} · {binfluencer.data.score} Bin
                    Lover points
                    {binfluencer.data.week && (
                      <>
                        {" "}
                        · Week of{" "}
                        {winnerDate.format(new Date(binfluencer.data.week))}
                      </>
                    )}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const selected = binfluencer.data;
                      if (!selected?.week) return;
                      setSelectedBinfluencer({
                        ...selected,
                        week: selected.week,
                      });
                      setTitle("Binfluencer of the Week 🏆");
                      setBody(
                        `@${selected.username} topped last week’s Bin Lover rankings with ${selected.score} ${selected.score === 1 ? "point" : "points"}. Tap to see the Binfluencers board.`,
                      );
                    }}
                  >
                    Use this winner
                  </Button>
                </>
              )}
            </div>
          )}
          <label className="field">
            Title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              maxLength={80}
            />
          </label>
          <label className="field">
            Message
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              required
              maxLength={240}
            />
          </label>
          {type === "standard" && (
            <label className="field">
              Open
              <select
                value={path}
                onChange={(event) => setPath(event.target.value as typeof path)}
              >
                <option value="/">Discover</option>
                <option value="/binboard">Binboard</option>
                <option value="/my-onlybins">My OnlyBins</option>
              </select>
            </label>
          )}
          <label className="field">
            Audience
            <select
              value={audience}
              onChange={(event) =>
                setAudience(event.target.value as typeof audience)
              }
            >
              <option value="self">My subscribed devices</option>
              <option value="subscribers">All subscribed devices</option>
            </select>
          </label>
        </fieldset>
        {review && (
          <p role="status" className="text-sm">
            Send to{" "}
            {audience === "self"
              ? "your subscribed devices"
              : "all subscribed devices"}
            ?
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" disabled={send.isPending || needsWinner}>
            {review ? "Send notification" : "Review send"}
          </Button>
          {review && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setReview(false)}
            >
              Edit
            </Button>
          )}
        </div>
        {send.data && !campaign.data && (
          <p role="status">Notification queued.</p>
        )}
        {campaign.data && (
          <p role="status" className="text-sm">
            Latest send · Pending {campaign.data.pending} · Accepted by push
            services {campaign.data.accepted}
            {" · Expired "}
            {campaign.data.expired} · Failed {campaign.data.failed}
            {" · Skipped "}
            {campaign.data.skipped} · Unconfirmed {campaign.data.uncertain}
          </p>
        )}
        {campaign.isError && (
          <p role="alert" className="text-sm">
            Could not load the latest send status.
          </p>
        )}
        {send.error && (
          <p role="alert" className="text-sm">
            {send.error.message}
          </p>
        )}
      </form>
    </details>
  );
}
