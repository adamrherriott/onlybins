import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const getPushPublicKey = createServerFn({ method: "GET" }).handler(
  () =>
    (process.env["PUSH_BATCH_SECRET"] &&
      process.env["VAPID_PRIVATE_KEY"] &&
      process.env["VAPID_PUBLIC_KEY"]) ||
    null,
);

export const sendPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        title: z.string().trim().min(1).max(80),
        body: z.string().trim().min(1).max(240),
        path: z.enum(["/", "/binboard", "/my-onlybins", "/#battle", "/binfluencers", "/my-onlybins?section=achievements"]),
        winner: z
          .object({
            week: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            kind: z.enum(["bin", "binfluencer"]),
          })
          .optional(),
        binId: z.string().uuid().optional(),
        binfluencer: z
          .object({
            week: z.string().datetime(),
            username: z.string(),
            score: z.number().int(),
          })
          .optional(),
        audience: z.enum(["self", "subscribers"]),
      })
      .refine(
        (data) =>
          Number(Boolean(data.binId)) +
            Number(Boolean(data.binfluencer)) +
            Number(Boolean(data.winner)) <=
          1,
        "Choose one featured winner.",
      )
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertPushAdmin(context.supabase, context.userId);
    const { queuePush } = await import("./push.server");
    const { binId, binfluencer, winner, ...message } = data;
    let path: string = message.path;
    if (binId) {
      const { data: bin, error } = await context.supabase
        .from("bins")
        .select("id")
        .eq("id", binId)
        .eq("moderation_status", "approved")
        .maybeSingle();
      if (error || !bin)
        throw new Error("Choose a published bin before sending.");
      path = `/bin/${bin.id}`;
    }
    if (binfluencer) {
      const { supabaseAdmin } =
        await import("@/integrations/supabase/client.server");
      const { readWeeklyBinfluencer } = await import("./binfluencers.server");
      const winner = await readWeeklyBinfluencer(supabaseAdmin, true);
      if (
        !winner ||
        winner.week !== binfluencer.week ||
        winner.username !== binfluencer.username ||
        winner.score !== binfluencer.score
      )
        throw new Error(
          "The weekly result has changed. Reload the winner before sending.",
        );
      path = "/binfluencers?period=all&sort=lover";
    }
    await queuePush({ ...message, path }, context.userId, winner);
    return { queued: true };
  });

export const getPushCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertPushAdmin(context.supabase, context.userId);
    const { latestPushCampaign } = await import("./push.server");
    return latestPushCampaign(context.userId);
  });

async function assertPushAdmin(
  supabase: SupabaseClient<Database>,
  userId: string,
) {
  const role = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (role.error || role.data !== true)
    throw new Error("Administrator access required.");
}
