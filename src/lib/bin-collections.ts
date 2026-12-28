import names from "./country-names.json";
import type { CategoryValue } from "./bins";
import { matchesRegion, normalisePlace, resolveCountries, type MapBin } from "./map-places";
export type CollectionKind = "countries" | "cities" | "types";
type Member = Pick<MapBin, "id" | "city" | "country" | "category">;
export type BinCollection<T extends Member = Member> = {
  kind: CollectionKind;
  slug: string;
  name: string;
  country?: string;
  duplicate?: boolean;
  bins: T[];
};
export const collectionKinds = ["countries", "cities", "types"] as const;
export function collectionPath(c: Pick<BinCollection, "kind" | "slug">) {
  return "/collections/" + c.kind + "/" + encodeURIComponent(c.slug);
}
export function collectionIndexable(c: BinCollection) {
  return indexableGroup(c.kind, c.bins.length, c.duplicate);
}

export function indexableGroup(kind: CollectionKind, count: number, duplicate = false) {
  return !duplicate && count >= (kind === "countries" ? 3 : 5);
}

const typeNames: Record<CategoryValue, string> = {
  recycling: "Recycling bins",
  general_waste: "General waste bins",
  food_waste: "Food waste bins",
  multi_stream: "Multi-stream bins",
  bin_stores: "Bin stores",
  bring_banks: "Bring banks",
  reverse_vending_machines: "Reverse vending machines",
  bin_truck: "Bin trucks",
  unusual_other: "Unusual bins",
};

export function collectionTypeName(value: string) {
  return Object.hasOwn(typeNames, value) ? typeNames[value as CategoryValue] : "Other bins";
}

export function collectionTitle(c: Pick<BinCollection, "kind" | "name" | "country">) {
  if (c.kind === "types") return collectionTypeName(c.name);
  const place = (name: string) =>
    /^(United Kingdom|United States|United Arab Emirates|Netherlands|Philippines|Bahamas|Maldives)$/.test(
      name,
    )
      ? "the " + name
      : name;
  return "Bins in " + (c.country ? c.name + ", " + place(c.country) : place(c.name));
}

export function collectionPlaces<T extends Member>(bins: T[]) {
  return resolveCountries(bins, names);
}

export function cityDetails(key: string, rawCity: string) {
  const city = key.slice(3);
  if (!city) return null;
  return {
    slug: key.slice(0, 2).toLowerCase() + "-" + city.replace(/ /g, "-"),
    name:
      normalisePlace(rawCity) === city
        ? rawCity.trim()
        : city.replace(/(^| )\p{L}/gu, (s) => s.toUpperCase()),
  };
}

export function buildCollections<T extends Member>(bins: T[]) {
  bins = [...new Map(bins.map((b) => [b.id, b])).values()];
  const groups = new Map<string, BinCollection<T>>();
  function add(kind: CollectionKind, slug: string, name: string, bin: T, country?: string) {
    const key = kind + ":" + slug;
    let group = groups.get(key);
    if (!group) {
      group = { kind, slug, name, bins: [], ...(country ? { country } : {}) };
      groups.set(key, group);
    }
    group.bins.push(bin);
  }
  for (const { bin, code, country, key } of collectionPlaces(bins)) {
    add("countries", code.toLowerCase(), country, bin);
    const city = cityDetails(key, bin.city);
    if (city) add("cities", city.slug, city.name, bin, country);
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
  return (
    (c.kind !== "types" && matchesRegion(c.slug.slice(0, 2).toUpperCase(), q)) ||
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
