// OnlyBins Testing only. A preview Worker has no database admin credential.
// Independently verify the caller here, even when invoked outside the Worker.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { z } from "npm:zod@3.25.76";

const place = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((name) => /\p{L}/u.test(name) && !/\p{Cc}/u.test(name));
const change = z
  .object({
    id: z.string().uuid(),
    updatedAt: z.string().datetime({ offset: true }),
    city: place,
    country: place,
    pin: z
      .tuple([z.number().min(-180).max(180), z.number().min(-85.05112).max(85.05112)])
      .nullish(),
  })
  .strict();

function reply(status: number, id?: string) {
  return Response.json(
    { saved: status === 200, id },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return reply(405);
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply(401);
  const url = Deno.env.get("SUPABASE_URL");
  if (url !== "https://kblmoatoltkyqwkbhryp.supabase.co") return reply(403);
  try {
    const input = change.safeParse(await request.json().catch(() => null));
    if (!input.success) return reply(400);
    const { id, updatedAt, city, country, pin } = input.data;
    const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
    const publicKey =
      JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default ??
      Deno.env.get("SUPABASE_ANON_KEY");
    const caller = createClient(url, publicKey, {
      auth,
      global: { headers: { Authorization: authorization } },
    });
    const identity = await caller.auth.getUser(authorization.slice(7));
    const user = identity.data.user;
    if (identity.error || !user?.email_confirmed_at) return reply(401);
    const role = await caller.rpc("has_role", { _user_id: user.id, _role: "admin" });
    if (role.error || role.data !== true) return reply(403);
    const legal = await caller.rpc("onlybins_my_legal_status");
    if (legal.error || legal.data?.enabled !== true || legal.data?.accepted !== true)
      return reply(403);
    const current = await caller
      .from("bins")
      .select("city,country,moderation_status,pin_longitude,pin_latitude")
      .eq("id", id)
      .eq("updated_at", updatedAt)
      .maybeSingle();
    if (current.error) return reply(500);
    const row = current.data;
    const pin_longitude = pin ? Number(pin[0].toFixed(5)) : null;
    const pin_latitude = pin ? Number(pin[1].toFixed(5)) : null;
    if (
      !row ||
      !["approved", "pending"].includes(row.moderation_status) ||
      (row.pin_latitude !== null && pin === undefined) ||
      (row.city.trim() === city &&
        row.country.trim() === country &&
        row.pin_longitude === pin_longitude &&
        row.pin_latitude === pin_latitude)
    )
      return reply(409);
    const privateKey =
      JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ??
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const admin = createClient(url, privateKey, { auth });
    const result = await admin
      .from("bins")
      .update({ city, country, pin_latitude, pin_longitude })
      .eq("id", id)
      .eq("updated_at", updatedAt)
      .eq("moderation_status", row.moderation_status)
      .select("id")
      .maybeSingle();
    if (result.error) return reply(500);
    return result.data?.id === id ? reply(200, id) : reply(409);
  } catch {
    return reply(500);
  }
});
