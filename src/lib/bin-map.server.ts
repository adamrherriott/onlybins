import { publicBinsClient } from "./public-bins.server";
import type { MapBin } from "./map-places";

// Read all public locations, independent of the sampled guest gallery and the voting queue.
export async function readMapBins(client: ReturnType<typeof publicBinsClient>) {
  const bins: MapBin[] = [];
  const size = 1000;
  let cursor: string | undefined;
  for (;;) {
    const query = client
      .from("bins")
      .select("id, title, city, country, category")
      .eq("moderation_status", "approved")
      .order("id");
    if (cursor) query.gt("id", cursor);
    const { data, error } = await query.limit(size);
    if (error || !data) throw new Error("We couldn’t load the bin map. Please try again.");
    for (const { id, title, city, country, category } of data) {
      bins.push({ id, title, city, country, category });
    }
    if (data.length < size) return bins;
    cursor = data.at(-1)?.id;
  }
}

// Only preview builds have these two non-secret settings. Use an anonymous
// client without a session and never forward the caller's auth or cookies.
export function previewClient() {
  const url = process.env["ONLYBINS_PUBLIC_MAP_URL"];
  const key = process.env["ONLYBINS_PUBLIC_MAP_PUBLISHABLE_KEY"];
  if (
    import.meta.env["VITE_ONLYBINS_ISOLATED_TEST"] !== "true" ||
    !url ||
    !key?.startsWith("sb_publishable_") ||
    url === process.env["SUPABASE_URL"]
  ) {
    throw new Error("The public map preview is unavailable.");
  }
  return publicBinsClient(url, key);
}

export async function readPreviewBin(client: ReturnType<typeof publicBinsClient>, id: string) {
  const { data, error } = await client
    .from("bins")
    .select("id, title, city, country, category, caption, owner_id")
    .eq("id", id)
    .eq("moderation_status", "approved")
    .maybeSingle();
  if (error) throw new Error("We couldn’t load this bin.");
  if (!data) return null;
  const maker = await client
    .from("profiles")
    .select("username")
    .eq("id", data.owner_id)
    .maybeSingle();
  return {
    id: data.id,
    title: data.title,
    city: data.city,
    country: data.country,
    category: data.category,
    caption: data.caption,
    username: maker.data?.username ?? null,
  };
}
