export type MapBin = {
  id: string;
  title: string;
  city: string;
  country: string;
  category: string;
  pin?: Point | null | undefined;
};
export type Point = [longitude: number, latitude: number];
export type Place = {
  key: string;
  name: string;
  country: string;
  coordinates: Point;
  bins: MapBin[];
};
export type Town = [name: string, ...point: Point];
type Gazetteer = Record<string, Town[]>;

export function normalisePlace(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/['’.]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export const countryAliases: Record<string, string> = {
  uk: "GB",
  turkey: "TR",
  "russian federation": "RU",
  britain: "GB",
  "great britain": "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  "northern ireland": "GB",
  usa: "US",
  "united states of america": "US",
  uae: "AE",
  "republic of ireland": "IE",
};

export function matchesRegion(code: string, normalisedQuery: string) {
  const q = normalisedQuery;
  return code === (Object.hasOwn(countryAliases, q) ? countryAliases[q] : q.toUpperCase());
}

export function matchingBinId(bins: MapBin[], query: string) {
  const q = normalisePlace(query);
  if (!q) return undefined;
  const exact = bins.find((bin) => normalisePlace(bin.title) === q);
  return exact?.id ?? bins.find((bin) => normalisePlace(bin.title).includes(q))?.id;
}

// A listing can show an approved bin even if its town is ambiguous. Its
// coordinates are explicitly null so it cannot be passed to either map.
type Unmapped = Omit<Place, "coordinates" | "bins"> & { coordinates: null; bins: [MapBin] };
export type ListedPlace = Place | Unmapped;
export type MapResult = { place: ListedPlace; bin?: MapBin };

export function unmappedBins(bins: MapBin[], places: Place[], names: Record<string, string>) {
  const remaining = new Map(bins.map((bin) => [bin.id, bin]));
  for (const place of places) {
    for (const bin of place.bins) remaining.delete(bin.id);
  }
  if (!remaining.size) return [];
  const missing = Array.from(remaining.values());
  const labels = new Map(resolveCountries(missing, names).map((row) => [row.bin.id, row]));
  return missing.map((bin): Unmapped => {
    const label = labels.get(bin.id);
    return {
      key: (label?.code ?? "--") + ":" + bin.id,
      name: bin.city,
      country: label?.country ?? bin.country,
      coordinates: null,
      bins: [bin],
    };
  });
}

export function searchMap(places: Place[], query: string, unmapped: Unmapped[] = []) {
  const q = normalisePlace(query);
  const exact: MapResult[] = [];
  const locations: MapResult[] = [];
  const titles: MapResult[] = [];
  const visible: Place[] = [];
  for (const place of places) {
    const location =
      !q ||
      matchesRegion(place.key.slice(0, 2), q) ||
      normalisePlace(place.name + " " + place.country).includes(q) ||
      place.bins.some((b) => normalisePlace(b.city + " " + b.country).includes(q));
    if (location) locations.push({ place });
    const matches: MapBin[] = [];
    if (q) {
      for (const bin of place.bins) {
        const title = normalisePlace(bin.title);
        if (!title.includes(q)) continue;
        matches.push(bin);
        (title === q ? exact : titles).push({ place, bin });
      }
    }
    // Keep one pin per place and count each bin only once when its name
    // and location both match. Selection still opens the whole location.
    if (location) visible.push(place);
    else if (matches.length) visible.push({ ...place, bins: matches });
  }
  const withoutPins: MapResult[] = [];
  for (const place of unmapped) {
    const bin = place.bins[0];
    const title = normalisePlace(bin.title);
    if (
      !q ||
      title.includes(q) ||
      matchesRegion(place.key.slice(0, 2), q) ||
      normalisePlace(place.name + " " + place.country).includes(q)
    ) {
      (q && title === q ? exact : withoutPins).push({ place, bin });
    }
  }
  const rows = [...exact, ...locations, ...titles, ...withoutPins];
  const single = exact.length === 1 ? exact[0] : rows.length === 1 ? rows[0] : undefined;
  const unpinned = rows.filter((row) => !row.place.coordinates).length;
  return { visible: q ? visible : places, rows, single, unpinned };
}

// A few uploads name a landmark or give an island/county as the country.
// Match the whole pair so these exceptions never affect unrelated towns.
const localNames = new Map<string, [string, string]>([
  ["corfu:corfu", ["GR", "Corfu"]],
  ["gran canaria:arguineguin", ["ES", "Arguineguín"]],
  ["surrey:weybridge", ["GB", "Weybridge"]],
]);
const townAliases = new Map<string, string>([
  ["GB:westminster", "City of Westminster"],
  ["GB:white waltham maidenhead", "White Waltham"],
  ["US:new york", "New York City"],
  ["US:nyc", "New York City"],
  ["TH:grand palace bangkok", "Bangkok"],
  ["TH:lumphini park bangkok", "Bangkok"],
  ["TH:lumpini park bangkok", "Bangkok"],
  ["TH:lumping park bangkok", "Bangkok"],
]);
// General place centres for named public sites and islands missing from the town index.
const landmarks: Record<string, Town[]> = {
  GB: [
    ["Bocketts Farm", -0.36, 51.28],
    ["Box Hill", -0.31, 51.25],
    ["Chatsworth House, Derbyshire", -1.61, 53.23],
    ["Greenfield, Oldham", -2.0, 53.54],
    ["Harman’s Cross", -2.02, 50.62],
  ],
  ES: [
    ["Arguineguín", -15.68, 27.76],
    ["Gran Canaria", -15.58, 27.96],
  ],
  ZA: [["Table Mountain", 18.41, -33.96]],
};

export function placeKey(code: string, city: string) {
  const key = code + ":" + normalisePlace(city);
  const alias = townAliases.get(key);
  return alias ? code + ":" + normalisePlace(alias) : key;
}

export function resolveCountries<T extends Pick<MapBin, "city" | "country">>(
  bins: T[],
  names: Record<string, string>,
) {
  const codes = new Map(Object.entries(countryAliases));
  for (const [code, country] of Object.entries(names)) {
    codes.set(normalisePlace(country), code);
    codes.set(code.toLowerCase(), code);
  }
  return bins.flatMap((bin) => {
    if (bin.country.includes("/") || bin.country.includes("\\")) return [];
    const country = normalisePlace(bin.country);
    const override = localNames.get(country + ":" + normalisePlace(bin.city));
    const code = override?.[0] ?? codes.get(country);
    if (!code || !Object.hasOwn(names, code)) return [];
    const city = override?.[1] ?? bin.city;
    return [{ bin, code, country: names[code]!, key: placeKey(code, city) }];
  });
}

export function groupPlaces(rows: ReturnType<typeof resolveCountries<MapBin>>, towns: Gazetteer) {
  const wanted = new Set(rows.map((row) => row.key));
  const matches = new Map<string, Town | null>();
  for (const [code, entries] of Object.entries(towns)) {
    for (const place of [...entries, ...(landmarks[code] ?? [])]) {
      const key = code + ":" + normalisePlace(place[0]);
      if (!wanted.has(key)) continue;
      // A shared name (e.g. Sutton) isn't enough evidence to choose one town.
      const previous = matches.get(key);
      if (previous === undefined) matches.set(key, place);
      else if (previous && (previous[1] !== place[1] || previous[2] !== place[2]))
        matches.set(key, null);
    }
  }
  const groups = new Map<string, Place>();
  for (const { bin, key, country } of rows) {
    // An explicit public pin can locate an unlisted place. Do not infer a
    // position for other uploads that happen to share the same name.
    const town: Town | null | undefined = matches.get(key) ?? (bin.pin && [bin.city, ...bin.pin]);
    if (!town) continue;
    const [name, lng, lat] = town;
    const group = groups.get(key) ?? {
      key,
      name,
      country,
      coordinates: [lng, lat],
      bins: [] as MapBin[],
    };
    group.bins.push(bin);
    groups.set(key, group);
  }
  return Array.from(groups.values()).sort(
    (a, b) => b.bins.length - a.bins.length || a.name.localeCompare(b.name, "en-GB"),
  );
}

async function readIndex<T>(name: string): Promise<T> {
  const response = await fetch("/map-places/" + name + ".json");
  if (!response.ok) throw new Error("Couldn’t load place names.");
  return response.json();
}

export const countryIndex = () => readIndex<Record<string, string>>("index");
export const countryCells = () => readIndex<Record<number, string[]>>("country-cells");

export function countryTowns(code: string) {
  if (!/^[A-Z]{2}$/.test(code)) throw new Error("Choose a country.");
  return readIndex<Town[]>(code);
}

export async function editorTowns(code: string) {
  const entries = await countryTowns(code);
  return [...entries, ...(landmarks[code] ?? [])];
}

// The location text stays in the app. The only requests are for our own static indexes.
export async function locateBins(bins: MapBin[]) {
  if (!bins.length) return { places: [] as Place[], towns: [] as Town[], unmapped: [] };
  const names = await countryIndex();
  const rows = resolveCountries(bins, names);
  const codes = new Set(rows.map((row) => row.code));
  const files = await Promise.all(
    Array.from(codes, async (code) => [code, await countryTowns(code)] as const),
  );
  const places = groupPlaces(rows, Object.fromEntries(files));
  return {
    places,
    unmapped: unmappedBins(bins, places, names),
    towns: files.flatMap(([, towns]) => towns),
  };
}
