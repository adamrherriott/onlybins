import { buildPushPayload } from "@block65/webcrypto-web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
const allowedPushHosts = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
]);

function isPushEndpoint(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      (allowedPushHosts.has(url.hostname) ||
        url.hostname.endsWith(".notify.windows.com") ||
        url.hostname.endsWith(".web.push.apple.com"))
    );
  } catch {
    return false;
  }
}

export async function deliverPush(
  db: SupabaseClient,
  subscriptionId: string,
  message: string,
  vapid: { publicKey: string; privateKey: string; subject: string },
  adminsOnly: boolean,
  campaign: string,
  retryAfter?: (seconds: number) => void,
) {
  // Re-read the subscription immediately before sending, including after opt-outs.
  const current = await db
    .rpc("ob_delivery_subscription", {
      p_campaign: campaign,
      device: subscriptionId,
      admin_required: adminsOnly,
    })
    .maybeSingle<{ endpoint: string; p256dh: string; auth: string }>();
  if (current.error) return adminsOnly ? "retry" : "failed";
  if (!current.data) return "skipped";
  const { endpoint, p256dh, auth } = current.data;
  if (!isPushEndpoint(endpoint)) return "failed";

  let request;
  try {
    request = await buildPushPayload(
      { data: message, options: { ttl: adminsOnly ? 86400 : 300 } },
      { endpoint, expirationTime: null, keys: { p256dh, auth } },
      vapid,
    );
  } catch {
    return "failed";
  }

  if (adminsOnly) {
    const headers = new Headers(request.headers);
    headers.set("Urgency", "high");
    request = { ...request, headers };
  }

  let response;
  try {
    response = await fetch(endpoint, {
      ...request,
      // Workers reject "error". Keep redirects manual so credentials stay on the push host.
      redirect: "manual",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    return "uncertain";
  }
  await response.body?.cancel().catch(() => undefined);
  if (response.ok) return "accepted";
  if (response.status === 404 || response.status === 410) {
    await db.from("push_subscriptions").delete().eq("id", subscriptionId);
    return "expired";
  }
  // Retry explicit transient provider rejections; do not retry ambiguous timeouts.
  if (adminsOnly && (response.status === 429 || response.status >= 500)) {
    const value = response.headers.get("Retry-After");
    if (value) {
      const seconds = /^\d+$/.test(value) ? Number(value) : (Date.parse(value) - Date.now()) / 1000;
      if (Number.isFinite(seconds)) retryAfter?.(Math.max(0, Math.min(86400, Math.ceil(seconds))));
    }
    return "retry";
  }
  return "failed";
}
