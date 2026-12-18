import { publicBinsClient } from "./public-bins.server";
import { pinTable, readPin, precisePinsEnabled } from "./map-pins";
import type { MapBin } from "./map-places";

// Read all public locations, independent of the sampled guest gallery and the voting queue.
export async function readMapBins(
  client: ReturnType<typeof publicBinsClient>,
  includePins = precisePinsEnabled,
  ownerId?: string,
  binId?: string,
) {
  const bins: MapBin[] = [];
  const size = binId ? 1 : 1000;
  let cursor: string | undefined;
  for (;;) {
    const table = pinTable(client);
    const query = (
      includePins
        ? table.select("id, title, city, country, category, pin_longitude, pin_latitude")
        : table.select("id, title, city, country, category")
    )
      .eq("moderation_status", "approved")
      .order("id");
    if (ownerId) query.eq("owner_id", ownerId);
    if (binId) query.eq("id", binId);
    if (cursor) query.gt("id", cursor);
    const { data, error } = await query.limit(size);
    if (error || !data) throw new Error("We couldn’t load the bin map. Please try again.");
    for (const row of data) {
      const { id, title, city, country, category } = row;
      const pin = includePins && readPin(row);
      bins.push({ id, title, city, country, category, ...(pin ? { pin } : {}) });
    }
    if (binId || data.length < size) return bins;
    cursor = data.at(-1)?.id;
  }
}

// Compatibility for older preview clients requesting the read-only map.
export function previewClient() {
  const url = process.env["SUPABASE_URL"];
  if (
    import.meta.env.VITE_ONLYBINS_ISOLATED_TEST !== "true" ||
    url !== "https://kblmoatoltkyqwkbhryp.supabase.co"
  ) {
    throw new Error("The test map is unavailable.");
  }
  return publicBinsClient(url, process.env["SUPABASE_PUBLISHABLE_KEY"]);
}

export async function readMapBin(client: ReturnType<typeof publicBinsClient>, id: string) {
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
