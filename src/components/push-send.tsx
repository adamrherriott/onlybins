import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getPushCampaign, sendPush } from "@/lib/push.functions";

async function pushAuthHeaders() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sign in again to manage notifications.");
  return { Authorization: `Bearer ${data.session.access_token}` };
}

export function PushSend() {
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
  const send = useMutation({
    mutationFn: async () => {
      return sendPush({
        data: { title, body, path, audience },
        headers: await pushAuthHeaders(),
      });
    },
    onSuccess: () => client.invalidateQueries({ queryKey: campaignKey }),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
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
          <Button type="submit" disabled={send.isPending}>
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
