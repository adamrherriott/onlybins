// Deploy only on OnlyBins Testing. Bundle the shared queries before deploying:
// bun build supabase/functions/preview-public-rankings/index.ts --external 'npm:*' --outfile /tmp/preview-public-rankings.js
// Public read, authenticated with this project's publishable API key (verify_jwt = false).
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { z } from "npm:zod@3.25.76";
import { rankingQueries } from "../../../src/lib/ranking-queries.server.ts";

const period = z.enum(["weekly", "monthly", "yearly", "all"]);
const input = z.discriminatedUnion("view", [
  z.object({ view: z.literal("binboard"), period }).strict(),
  z
    .object({
      view: z.literal("binfluencers"),
      period,
      sort: z.enum(["loves", "bins", "shared", "lover"]),
    })
    .strict(),
  z.object({ view: z.literal("loveCount"), id: z.string().uuid() }).strict(),
]);

function reply(status: number, body: unknown = null) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return reply(405);
  const url = Deno.env.get("SUPABASE_URL");
  if (url !== "https://kblmoatoltkyqwkbhryp.supabase.co") return reply(403);

  try {
    const key = request.headers.get("apikey");
    const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
    if (!key?.startsWith("sb_publishable_") || !Object.values(keys).includes(key))
      return reply(401);
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return reply(400);
    const query = parsed.data;
    const auth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };
    if (query.view === "loveCount") {
      // Never trust a caller to supply an approved bin. Check it with anonymous RLS.
      const { data, error } = await createClient(url, key, { auth })
        .from("bins")
        .select("id")
        .eq("id", query.id)
        .eq("moderation_status", "approved")
        .maybeSingle();
      if (error) return reply(500);
      if (!data) return reply(404);
    }
    const secret =
      JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ??
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const rankings = rankingQueries(createClient(url, secret, { auth }));
    switch (query.view) {
      case "binboard":
        return reply(200, await rankings.binboard(query.period));
      case "binfluencers":
        return reply(200, await rankings.binfluencers(query.period, query.sort));
      case "loveCount":
        return reply(200, await rankings.loveCount(query.id));
    }
  } catch {
    return reply(500);
  }
});
