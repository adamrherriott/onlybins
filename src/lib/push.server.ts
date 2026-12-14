import { deliverPush } from "./push-delivery";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

type PushMessage = {
  title: string;
  body: string;
  path: string;
  audience: "self" | "subscribers";
};

const db = supabaseAdmin as unknown as SupabaseClient;

type PushBatch = {
  batch_id: string;
  campaign_id: string;
  title: string;
  body: string;
  path: string;
  admins_only: boolean;
  subscription_ids: string[];
};

type PushCampaign = {
  id: string;
  pending: number;
  accepted: number;
  expired: number;
  failed: number;
  skipped: number;
  uncertain: number;
};

function deliveryConfig() {
  const publicKey = process.env["VAPID_PUBLIC_KEY"];
  const privateKey = process.env["VAPID_PRIVATE_KEY"];
  if (!publicKey || !privateKey || !process.env["PUSH_BATCH_SECRET"]) {
    throw new Error("Push delivery is awaiting configuration.");
  }
  return { publicKey, privateKey, subject: "mailto:support@onlybins.app" };
}

export async function queuePush(
  message: PushMessage,
  sender: string,
  winner?: { week: string; kind: "bin" | "binfluencer" },
) {
  deliveryConfig();
  const { data, error } = await db.rpc(
    winner ? "onlybins_queue_winner_push" : "onlybins_queue_push",
    {
      sender,
      audience: message.audience,
      notification_title: message.title,
      notification_body: message.body,
      ...(winner
        ? { winner_week: winner.week, winner_kind: winner.kind }
        : { notification_path: message.path }),
    },
  );
  if (error) throw new Error("Could not queue the notification.");
  if (!data) throw new Error("Wait one minute before sending again to this audience.");
}

export async function latestPushCampaign(sender: string) {
  const { data, error } = await db
    .rpc("onlybins_latest_push_campaign", { sender })
    .maybeSingle<PushCampaign>();
  if (error) throw new Error("Could not load notification progress.");
  return data;
}

export async function runPushBatch() {
  const vapid = deliveryConfig();
  const closure = await db.rpc("onlybins_close_previous_week");
  if (closure.error) console.error("Could not archive last week’s winners.", closure.error.code);
  const { data: batch, error } = await db.rpc("onlybins_take_push_batch").maybeSingle<PushBatch>();
  if (error) throw new Error("Could not claim a push batch.");
  if (!batch) return;
  const message = JSON.stringify({ title: batch.title, body: batch.body, path: batch.path });
  const results = await Promise.all(
    batch.subscription_ids.map(async (subscriptionId) => ({
      subscription_id: subscriptionId,
      state: await deliverPush(
        db,
        subscriptionId,
        message,
        vapid,
        batch.admins_only,
        batch.campaign_id,
      ),
    })),
  );
  const finished = await db.rpc("onlybins_finish_push_batch", {
    batch: batch.batch_id,
    results,
  });
  if (finished.error) throw new Error("Could not record push batch outcomes.");
}
