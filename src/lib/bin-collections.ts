import { countryAliases, normalisePlace, resolveCountries, type MapBin } from "./map-places";
export type CollectionKind = "countries" | "cities" | "types";
export type BinCollection = {
  kind: CollectionKind;
  slug: string;
  name: string;
  country?: string;
  duplicate?: boolean;
  bins: MapBin[];
};
export const collectionKinds = ["countries", "cities", "types"] as const;
export function collectionPath(c: Pick<BinCollection, "kind" | "slug">) {
  return "/collections/" + c.kind + "/" + encodeURIComponent(c.slug);
}
export function collectionIndexable(c: BinCollection) {
  return !c.duplicate && c.bins.length >= (c.kind === "countries" ? 3 : 5);
}
// Same region labels and aliases as the globe, without loading the town gazetteer.
const labels = new Intl.DisplayNames(["en-GB"], { type: "region", fallback: "none" });
const names: Record<string, string> = {};
for (const a of "ABCDEFGHIJKLMNOPQRSTUVWXYZ")
  for (const b of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
    const code = a + b;
    // CLDR recognises UK as an alternate region code; retain the globe’s canonical GB.
    if (Intl.getCanonicalLocales("en-" + code)[0] !== "en-" + code) continue;
    const name = labels.of(code);
    if (name && name !== code) names[code] = name;
  }
export function buildCollections(bins: MapBin[]) {
  bins = [...new Map(bins.map((b) => [b.id, b])).values()];
  const groups = new Map<string, BinCollection>();
  function add(kind: CollectionKind, slug: string, name: string, bin: MapBin, country?: string) {
    const key = kind + ":" + slug;
    let group = groups.get(key);
    if (!group) {
      group = { kind, slug, name, bins: [], ...(country ? { country } : {}) };
      groups.set(key, group);
    }
    group.bins.push(bin);
  }
  for (const { bin, code, country, key } of resolveCountries(bins, names)) {
    add("countries", code.toLowerCase(), country, bin);
    const city = key.slice(3);
    if (city)
      add(
        "cities",
        code.toLowerCase() + "-" + city.replace(/ /g, "-"),
        normalisePlace(bin.city) === city
          ? bin.city.trim()
          : city.replace(/(^| )\p{L}/gu, (s) => s.toUpperCase()),
        bin,
        country,
      );
  }
  for (const bin of bins) {
    if (normalisePlace(bin.category)) add("types", bin.category, bin.category, bin);
  }
  for (const c of groups.values()) {
    if (
      c.kind === "cities" &&
      groups.get("countries:" + c.slug.slice(0, 2))?.bins.length === c.bins.length
    )
      c.duplicate = true;
  }
  return [...groups.values()].sort(
    (a, b) =>
      b.bins.length - a.bins.length ||
      a.name.localeCompare(b.name, "en-GB") ||
      a.slug.localeCompare(b.slug),
  );
}

export function matchesCollection(c: BinCollection, label: string, query: string) {
  const q = normalisePlace(query);
  const region = Object.hasOwn(countryAliases, q) ? countryAliases[q]?.toLowerCase() : q;
  return (
    (c.kind !== "types" && region === c.slug.slice(0, 2)) ||
    normalisePlace(label + " " + (c.country ?? "")).includes(q)
  );
}
export type CollectionBrowserState = {
  kind: CollectionKind;
  query: string;
  sort: string;
  page: number;
};
export const initialCollectionBrowserState: CollectionBrowserState = {
  kind: "countries",
  query: "",
  sort: "count",
  page: 1,
};
