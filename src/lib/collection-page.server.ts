import { categories } from "./bins";
import {
  cityDetails,
  collectionPlaces,
  indexableGroup,
  type CollectionKind,
} from "./bin-collections";
import type { MapBin } from "./map-places";
import type { publicBinsClient } from "./public-bins.server";

export const pageSize = 24;
const fields = "id, title, city, country, category";
const unavailable = "We couldn’t load this collection. Please try again.";

export async function readCollectionPage(
  client: ReturnType<typeof publicBinsClient>,
  { kind, slug, page }: { kind: CollectionKind; slug: string; page: number },
) {
  const offset = (page - 1) * pageSize;
  if (offset < 0 || !Number.isSafeInteger(offset + pageSize)) return null;

  if (kind === "types") {
    const type = categories.find((c) => c.value === slug);
    if (!type) return null;
    const { data, count, error } = await client
      .from("bins")
      .select(fields, { count: "exact" })
      .eq("moderation_status", "approved")
      .eq("category", type.value)
      .order("id")
      .range(offset, offset + pageSize - 1);
    if (error?.code === "PGRST103") return null;
    if (error || !data || count === null) throw new Error(unavailable);
    if (!data.length) return null;
    return {
      kind,
      slug,
      page,
      name: slug,
      country: "",
      total: count,
      indexable: indexableGroup(kind, count),
      bins: data,
    };
  }

  // Free-text locations can include aliases and landmarks. Resolve one batch
  // at a time, retaining only this page and the two counts for indexability.
  const code = slug.slice(0, 2).toUpperCase();
  if (!/^[a-z]{2}$/.test(slug.slice(0, 2)) || (kind === "countries" && slug.length !== 2))
    return null;
  const bins: Omit<MapBin, "pin">[] = [];
  let countryTotal = 0;
  let total = 0;
  let name = "";
  let country = "";
  let cursor: string | undefined;
  for (;;) {
    const query = client
      .from("bins")
      .select(fields)
      .eq("moderation_status", "approved")
      .order("id");
    if (cursor) query.gt("id", cursor);
    const { data, error } = await query.limit(1000);
    if (error || !data) throw new Error(unavailable);
    for (const row of collectionPlaces(data)) {
      if (row.code !== code) continue;
      countryTotal++;
      if (kind === "cities") {
        const city = cityDetails(row.key, row.bin.city);
        if (city?.slug !== slug) continue;
        name ||= city.name;
        country = row.country;
      } else name = row.country;
      if (total >= offset && bins.length < pageSize) bins.push(row.bin);
      total++;
    }
    if (data.length < 1000) break;
    cursor = data.at(-1)?.id;
  }
  if (!bins.length) return null;
  return {
    kind,
    slug,
    page,
    name,
    country,
    total,
    indexable: indexableGroup(kind, total, kind === "cities" && total === countryTotal),
    bins,
  };
}
