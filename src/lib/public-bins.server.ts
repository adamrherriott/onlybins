import { missingDimensions } from "./image-schema";
import { createClient } from "@supabase/supabase-js";
import { rankDiscoverBins } from "@/lib/voting";
import type { Database } from "@/integrations/supabase/types";

// Each caller reads runtime configuration inside its server handler.
export function publicBinsClient(url: string | undefined, key: string | undefined) {
  if (!url || !key) throw new Error("Could not load this bin. Please try again.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: async (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        const started = performance.now();
        const diagnostic = import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true";
        const resource = new URL(
          typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
        ).pathname;
        try {
          const response = await fetch(input, { ...init, headers });
          if (diagnostic)
            console.info("SEO preview upstream", {
              resource,
              status: response.status,
              elapsedMs: Math.round(performance.now() - started),
            });
          return response;
        } catch (error) {
          if (diagnostic)
            console.error("SEO preview upstream failed", {
              resource,
              elapsedMs: Math.round(performance.now() - started),
              kind: error instanceof Error ? error.name : "unknown",
            });
          throw error;
        }
      },
    },
  });
}

export async function readApprovedPhoto(client: ReturnType<typeof publicBinsClient>, id: string) {
  const { data, error } = await client
    .from("bins")
    .select("image_path, city")
    .eq("id", id)
    .eq("moderation_status", "approved")
    .maybeSingle();
  if (error) throw new Error("Could not check photo visibility.");
  return data;
}

export async function readApprovedBin(client: ReturnType<typeof publicBinsClient>, id: string) {
  const { data, error } = await client
    .from("bins")
    .select(
      "id, owner_id, title, caption, city, country, category, image_path, image_width, image_height, moderation_status",
    )
    .eq("id", id)
    .eq("moderation_status", "approved")
    .maybeSingle();
  if (missingDimensions(error)) {
    const legacy = await client
      .from("bins")
      .select(
        "id, owner_id, title, caption, city, country, category, image_path, moderation_status",
      )
      .eq("id", id)
      .eq("moderation_status", "approved")
      .maybeSingle();
    if (!legacy.error) {
      return legacy.data ? { ...legacy.data, image_width: null, image_height: null } : null;
    }
  }
  if (error) throw new Error("Could not load this bin. Please try again.");
  return data;
}

export async function readPublicDiscovery(
  client: ReturnType<typeof publicBinsClient>,
  seed: string = crypto.randomUUID(),
) {
  type GalleryBin = Pick<
    Database["public"]["Tables"]["bins"]["Row"],
    "id" | "owner_id" | "title" | "city" | "country" | "category"
  >;
  const eligible: GalleryBin[] = [];
  const pageSize = 1000;
  let cursor: string | undefined;
  for (;;) {
    const query = client
      .from("bins")
      .select("id, owner_id, title, city, country, category")
      .eq("moderation_status", "approved")
      .order("id");
    if (cursor) query.gt("id", cursor);
    const { data, error } = await query.limit(pageSize);
    if (error) throw new Error("Could not load the bins. Please try again.");
    eligible.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
    cursor = data.at(-1)?.id;
  }
  const rows = (await rankDiscoverBins(eligible, seed)).slice(0, 50);
  const makers = rows.length
    ? await client
        .from("profiles")
        .select("id, username")
        .in("id", [...new Set(rows.map((bin) => bin.owner_id))])
    : { data: [] };
  const usernames = new Map((makers.data ?? []).map((person) => [person.id, person.username]));
  // Explicit projection: no owner IDs, storage paths or private account fields leave the server.
  return rows.map((bin) => ({
    id: bin.id,
    title: bin.title,
    city: bin.city,
    country: bin.country,
    category: bin.category,
    username: usernames.get(bin.owner_id),
    imageUrl: `/api/public/bin-photo/${encodeURIComponent(bin.id)}?size=thumbnail`,
  }));
}

export async function readSitemapBins(client: ReturnType<typeof publicBinsClient>) {
  const bins: {
    id: string;
    city: string;
    country: string;
    category: string;
    updated_at: string;
  }[] = [];
  let cursor: string | undefined;
  for (;;) {
    const query = client
      .from("bins")
      .select("id, updated_at, city, country, category")
      .eq("moderation_status", "approved")
      .order("id");
    if (cursor) query.gt("id", cursor);
    const { data, error } = await query.limit(1000);
    if (error || !data) throw new Error("Could not load the sitemap.");
    bins.push(...data);
    if (data.length < 1000) return bins;
    cursor = data.at(-1)?.id;
  }
}
