import { useState, type FormEvent } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getPushCampaign, sendPush } from "@/lib/push.functions";
import {
  adminDate,
  adminDetailsQuery,
  winnerLabels,
  type ArchivedWinner,
} from "@/lib/admin-details";

async function pushAuthHeaders() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sign in again to manage notifications.");
  return { Authorization: `Bearer ${data.session.access_token}` };
}

function draftFor(winner: ArchivedWinner) {
  if (winner.kind === "bin") {
    return `The votes are in. ${winner.name} won your hearts with ${winner.score} ${winner.score === 1 ? "Love" : "Loves"}. Tap to meet the winner.`;
  }
  return `@${winner.name} won Binfluencer of the Week with ${winner.score} Bin Lover ${winner.score === 1 ? "point" : "points"}. Tap to see the Binfluencers board.`;
}

export function PushSend({ preset }: { preset?: ArchivedWinner | null }) {
  const { user } = useAuth();
  const userId = user?.id ?? "";
  const client = useQueryClient();
  const [open, setOpen] = useState(true);
  const [type, setType] = useState<"standard" | ArchivedWinner["kind"]>(
    preset?.kind ?? "standard",
  );
  const [week, setWeek] = useState(preset?.week ?? "");
  const [title, setTitle] = useState(
    preset ? winnerLabels[preset.kind] + " 🏆" : "",
  );
  const [body, setBody] = useState(preset ? draftFor(preset) : "");
const [path, setPath] = useState<
  "/" |
  "/map" |
  "/speed-dating" |
  "/upload" |
  "/binboard" |
  "/binfluencers" |
  "/my-onlybins" |
  "/my-onlybins?section=achievements"
>("/");
  const [audience, setAudience] = useState<"self" | "subscribers">("self");
  const [review, setReview] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const campaignKey = ["latest-push-campaign", userId];
  const campaign = useQuery({
    queryKey: campaignKey,
    enabled: open && !!user,
    queryFn: async () => getPushCampaign({ headers: await pushAuthHeaders() }),
    refetchInterval: (query) => (query.state.data?.pending ? 5_000 : false),
  });
  const audienceCounts = useQuery({
    ...adminDetailsQuery("audiences", userId),
    enabled: open && !!user,
  });
  const archive = useQuery({
    ...adminDetailsQuery("winners", userId),
    enabled: open && !!user && type !== "standard",
  });
  const choices = archive.data?.filter(
    (entry) => entry.kind === type && entry.canSend,
  );
  const winner = choices?.find((entry) => entry.week === week);
  const count = audienceCounts.data?.[audience];
  const countText =
    count &&
    `${count.users} ${count.users === 1 ? "user" : "users"} · ${count.devices} subscribed ${count.devices === 1 ? "device" : "devices"}`;
  const send = useMutation({
    mutationFn: async () =>
      sendPush({
        data: {
          title,
          body,
          path,
          audience,
          ...(winner
            ? { winner: { week: winner.week, kind: winner.kind } }
            : {}),
        },
        headers: await pushAuthHeaders(),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: campaignKey });
      void client.invalidateQueries({
        queryKey: ["admin-details", userId, "winners"],
      });
    },
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (reviewing || send.isPending || (type !== "standard" && !winner)) return;
    if (!review) {
      setReviewing(true);
      send.reset();
      const latest = await audienceCounts.refetch();
      setReviewing(false);
      if (latest.isSuccess && latest.data[audience].devices > 0)
        setReview(true);
      return;
    }
    if (!count?.devices || audienceCounts.isError) return;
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
        <fieldset
          disabled={review || reviewing || send.isPending}
          className="space-y-3"
        >
          <label className="field">
            Notification type
            <select
              value={type}
              onChange={(event) => {
                setType(event.target.value as typeof type);
                setWeek("");
              }}
            >
              <option value="standard">Standard</option>
              <option value="bin">Bin of the Week</option>
              <option value="binfluencer">Binfluencer of the Week</option>
            </select>
          </label>
          {type !== "standard" && (
            <>
              <label className="field">
                {type === "bin" ? "Winning bin" : "Winning Binfluencer"}
                <select
                  value={week}
                  required
                  onChange={(event) => {
                    const selected = choices?.find(
                      (entry) => entry.week === event.target.value,
                    );
                    setWeek(event.target.value);
                    if (selected) {
                      setTitle(winnerLabels[selected.kind] + " 🏆");
                      setBody(draftFor(selected));
                    }
                  }}
                >
                  <option value="">Select a completed week</option>
                  {choices?.map((entry) => (
                    <option key={entry.week} value={entry.week}>
                      {adminDate.format(new Date(entry.week))} · {entry.name}
                    </option>
                  ))}
                </select>
              </label>
              {archive.isPending && <p role="status">Loading past winners…</p>}
              {archive.isError && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void archive.refetch()}
                >
                  Retry loading winners
                </Button>
              )}
              {choices?.length === 0 && <p>No past winners are available.</p>}
              {winner?.binId && (
                <figure className="space-y-1">
                  <img
                    className="h-28 w-48 rounded-md object-cover"
                    alt={winner.name}
                    src={`/api/public/bin-photo/${encodeURIComponent(winner.binId)}?size=thumbnail`}
                  />
                  <figcaption className="text-sm text-muted-foreground">
                    Opens the winning bin’s profile. Photo display varies by
                    device.
                  </figcaption>
                </figure>
              )}
            </>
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
<option value="/map">Map</option>
<option value="/speed-dating">Speed Dating</option>
<option value="/upload">Upload</option>
<option value="/binboard">Binboard</option>
<option value="/binfluencers">Binfluencers</option>
<option value="/my-onlybins">My OnlyBins</option>
<option value="/my-onlybins?section=achievements">My Achievements</option>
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
          <p role="status" className="text-sm">
            {countText ??
              (audienceCounts.isPending
                ? "Checking audience…"
                : "Audience count unavailable")}
          </p>
        </fieldset>
        {audienceCounts.isError && (
          <Button
            type="button"
            variant="outline"
            onClick={() => void audienceCounts.refetch()}
          >
            Retry audience count
          </Button>
        )}
        {review && (
          <p role="status" className="text-sm font-medium">
            Confirm send to {countText ?? "this audience"}. Subscriptions may
            change before dispatch.
          </p>
        )}
        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={
              reviewing ||
              send.isPending ||
              !count?.devices ||
              audienceCounts.isError ||
              (type !== "standard" && !winner)
            }
          >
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
