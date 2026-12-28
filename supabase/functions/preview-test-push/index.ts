// Explicit admin self-tests and capability receipts on the isolated project.
// This endpoint has no broadcast or scheduler mode.
import { createClient } from "@supabase/supabase-js";
import { deliverPush } from "../../../src/lib/push-delivery.ts";
const reply = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
Deno.serve(async (request) => {
  try {
    const url = Deno.env.get("SUPABASE_URL"),
      header = request.headers.get("Authorization");
    if (url !== "https://kblmoatoltkyqwkbhryp.supabase.co" || request.method !== "POST")
      return reply(403, { ok: false });
    // A service worker has no signed-in session. Only a random per-device
    // capability can acknowledge an already-claimed admin alert; no data is returned.
    const raw = await request.text();
    if (raw.length > 1024) return reply(400, { ok: false });
    const input = JSON.parse(raw);
    const service =
      JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ??
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (input?.operation === "receipt") {
      if (
        raw.length > 256 ||
        Object.keys(input).sort().join(",") !== "displayed,operation,token" ||
        typeof input.token !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.token) ||
        typeof input.displayed !== "boolean"
      )
        return reply(400, { ok: false });
      const admin = createClient(url, service, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error } = await admin.rpc("onlybins_admin_push_receipt", {
        token: input.token,
        displayed: input.displayed,
      });
      return reply(error ? 503 : 200, { ok: !error });
    }
    if (!header?.startsWith("Bearer ")) return reply(403, { ok: false });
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
    const { title, body, path } = input;
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 80 ||
      typeof body !== "string" ||
      !body.trim() ||
      body.length > 240 ||
      typeof path !== "string" ||
      !/^\/(?:#battle|map|speed-dating|upload|binboard|binfluencers|my-onlybins(?:\?section=achievements)?|bin\/[a-f0-9-]{36})?$/.test(
        path,
      )
    )
      return reply(400, { ok: false });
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
    // The queue RPC above snapshots only this administrator's own subscriptions.
    // Mark this self-test as an admin alert so it exercises the receipt path and history.
    const marked = await admin
      .from("push_campaigns")
      .update({ admins_only: true })
      .eq("id", campaign)
      .eq("created_by", user.id)
      .select("id")
      .single();
    if (marked.error) return reply(503, { ok: false });
    const batch = crypto.randomUUID();
    const claim = await admin
      .from("push_campaign_devices")
      .update({
        state: "sending",
        batch_id: batch,
        claimed_at: new Date().toISOString(),
        attempts: 1,
      })
      .eq("campaign_id", campaign)
      .eq("state", "pending")
      .select("subscription_id,receipt_token");
    if (claim.error) return reply(503, { ok: false });
    for (let i = 0; i < claim.data.length; i += 15) {
      const results = await Promise.all(
        claim.data.slice(i, i + 15).map(async (d) => {
          const payload = JSON.stringify({
            title,
            body,
            path,
            notificationId: campaign,
            receipt: d.receipt_token,
          });
          const state = await deliverPush(admin, d.subscription_id, payload, vapid, true, campaign);
          // Preview deliberately has no scheduler. Never queue an automatic retry here.
          return {
            subscription_id: d.subscription_id,
            state: state === "retry" ? "failed" : state,
          };
        }),
      );
      const finished = await admin.rpc("onlybins_finish_push_batch", { batch, results });
      if (finished.error) return reply(503, { ok: false });
    }
    return reply(200, { ok: true });
  } catch {
    return reply(503, { ok: false });
  }
});
