import type { publicBinsClient } from "./public-bins.server";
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
