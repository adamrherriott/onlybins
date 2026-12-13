// Explicit admin self-tests on the isolated project. This endpoint has no broadcast or scheduler mode.
import { createClient } from "@supabase/supabase-js";
import { deliverPush } from "../../../src/lib/push-delivery.ts";
const reply = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
Deno.serve(async (request) => {
  try {
    const url = Deno.env.get("SUPABASE_URL"),
      header = request.headers.get("Authorization");
    if (
      url !== "https://kblmoatoltkyqwkbhryp.supabase.co" ||
      request.method !== "POST" ||
      !header?.startsWith("Bearer ")
    )
      return reply(403, { ok: false });
    const anon =
      JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default ??
      Deno.env.get("SUPABASE_ANON_KEY");
    const db = createClient(url, anon, {
      global: { headers: { Authorization: header } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const {
      data: { user },
    } = await db.auth.getUser(header.slice(7));
    if (!user?.email_confirmed_at) return reply(403, { ok: false });
    const role = await db.rpc("has_role", { _user_id: user.id, _role: "admin" });
    if (role.error || role.data !== true) return reply(403, { ok: false });
    const { title, body, path } = await request.json();
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 80 ||
      typeof body !== "string" ||
      !body.trim() ||
      body.length > 240 ||
      typeof path !== "string" ||
      !/^\/(?:#battle|binboard|binfluencers|my-onlybins(?:\?section=achievements)?|bin\/[a-f0-9-]{36})?$/.test(
        path,
      )
    )
      return reply(400, { ok: false });
    const service =
      JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ??
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const admin = createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: vapid, error: configError } = await admin.rpc("ob_preview_vapid");
    if (configError || !vapid?.privateKey) return reply(503, { ok: false });
    const { count, error: audienceError } = await admin
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    if (audienceError) return reply(503, { ok: false });
    if (!count)
      return reply(200, { ok: false, message: "You have no subscribed devices on this preview." });
    const { data: campaign, error } = await admin.rpc("onlybins_queue_push", {
      sender: user.id,
      audience: "self",
      notification_title: title,
      notification_body: body,
      notification_path: path,
    });
    if (error || !campaign)
      return reply(200, {
        ok: false,
        message: "Please wait a minute before sending another test.",
      });
    const payload = JSON.stringify({ title, body, path });
    const batch = crypto.randomUUID();
    const claim = await admin
      .from("push_campaign_devices")
      .update({ state: "sending", batch_id: batch, claimed_at: new Date().toISOString() })
      .eq("campaign_id", campaign)
      .eq("state", "pending")
      .select("subscription_id");
    if (claim.error) return reply(503, { ok: false });
    for (let i = 0; i < claim.data.length; i += 15) {
      const results = await Promise.all(
        claim.data
          .slice(i, i + 15)
          .map(async (d) => ({
            subscription_id: d.subscription_id,
            state: await deliverPush(admin, d.subscription_id, payload, vapid, false, campaign),
          })),
      );
      const finished = await admin.rpc("onlybins_finish_push_batch", { batch, results });
      if (finished.error) return reply(503, { ok: false });
    }
    return reply(200, { ok: true });
  } catch {
    return reply(503, { ok: false });
  }
});
