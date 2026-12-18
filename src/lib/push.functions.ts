import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const getPushPublicKey = createServerFn({ method: "GET" }).handler(async () => {
  if (import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true") {
    const { publicBinsClient } = await import("./public-bins.server");
    const url = process.env["SUPABASE_URL"];
    if (url !== "https://kblmoatoltkyqwkbhryp.supabase.co") return null;
    const db = publicBinsClient(
      url,
      process.env["SUPABASE_PUBLISHABLE_KEY"],
    ) as unknown as SupabaseClient;
    const { data } = await db.rpc("ob_preview_push_public_key");
    return typeof data === "string" ? data : null;
  }
  return (
    (process.env["PUSH_BATCH_SECRET"] &&
      process.env["VAPID_PRIVATE_KEY"] &&
      process.env["VAPID_PUBLIC_KEY"]) ||
    null
  );
});

export const sendPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        title: z.string().trim().min(1).max(80),
        body: z.string().trim().min(1).max(240),
        path: z.enum([
          "/",
          "/map",
          "/speed-dating",
          "/upload",
          "/binboard",
          "/binfluencers",
          "/my-onlybins",
          "/my-onlybins?section=achievements",
          "/#battle",
        ]),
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
            score: z.number().finite().multipleOf(0.5),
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
      if (error || !bin) throw new Error("Choose a published bin before sending.");
      path = `/bin/${bin.id}`;
    }
    if (binfluencer) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { readWeeklyBinfluencer } = await import("./binfluencers.server");
      const winner = await readWeeklyBinfluencer(supabaseAdmin, true);
      if (
        !winner ||
        winner.week !== binfluencer.week ||
        winner.username !== binfluencer.username ||
        winner.score !== binfluencer.score
      )
        throw new Error("The weekly result has changed. Reload the winner before sending.");
      path = "/binfluencers?period=all&sort=lover";
    }
    if (
      import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" &&
      message.audience === "self" &&
      !winner
    ) {
      if (process.env["SUPABASE_URL"] !== "https://kblmoatoltkyqwkbhryp.supabase.co")
        throw new Error("Test push unavailable.");
      const { data: result, error } = await context.supabase.functions.invoke("preview-test-push", {
        body: { title: message.title, body: message.body, path },
      });
      if (error || !result?.ok)
        throw new Error(
          result?.message || "Test push unavailable. Enable this preview on a device first.",
        );
    } else await queuePush({ ...message, path }, context.userId, winner);
    return { queued: true };
  });

export const getPushCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertPushAdmin(context.supabase, context.userId);
    if (import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true") {
      const db = context.supabase as unknown as SupabaseClient;
      const { data, error } = await db.rpc("ob_preview_my_push_status").maybeSingle<{
        id: string;
        pending: number;
        accepted: number;
        expired: number;
        failed: number;
        skipped: number;
        uncertain: number;
      }>();
      if (error) throw new Error("Could not load test notification progress.");
      return data;
    }
    const { latestPushCampaign } = await import("./push.server");
    return latestPushCampaign(context.userId);
  });

async function assertPushAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const role = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (role.error || role.data !== true) throw new Error("Administrator access required.");
}
