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
  .inputValidator((input: unknown) =>
    z
      .object({
        title: z.string().trim().min(1).max(80),
        body: z.string().trim().min(1).max(240),
        path: z.enum(["/", "/binboard", "/my-onlybins"]),
        binId: z.string().uuid().optional(),
        audience: z.enum(["self", "subscribers"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertPushAdmin(context.supabase, context.userId);
    const { queuePush } = await import("./push.server");
    const { binId, ...message } = data;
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
    await queuePush({ ...message, path }, context.userId);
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
