import { geoDistance } from "d3-geo";
import { normalisePlace, placeKey, type Point, type Town } from "./map-places";

// The edit preview and the public map must resolve the same, readable place label.
export function indexTowns(code: string, towns: Town[]) {
  const byName = new Map<string, Town>();
  const conflicts = new Set<string>();
  for (const town of towns) {
    const key = code + ":" + normalisePlace(town[0]);
    const other = byName.get(key);
    if (other && (other[1] !== town[1] || other[2] !== town[2])) conflicts.add(key);
    byName.set(key, town);
  }
  for (const key of conflicts) byName.delete(key);
  const options = [...byName].map(([key, town]) => ({
    name: key.slice(3),
    base: normalisePlace(town[0].split(",")[0]!),
    town,
  }));
  return {
    match: (city: string) => byName.get(placeKey(code, city)),
    search: (city: string) => {
      const text = normalisePlace(city);
      if (!text) return [];
      return options
        .filter(({ name }) => name.includes(text))
        .sort(
          (a, b) =>
            Number(a.name !== text) - Number(b.name !== text) ||
            Number(a.base !== text) - Number(b.base !== text) ||
            Number(!a.name.startsWith(text)) - Number(!b.name.startsWith(text)) ||
            a.name.length - b.name.length ||
            a.name.localeCompare(b.name, "en-GB"),
        )
        .slice(0, 8)
        .map(({ town }) => town);
    },
    entries: Array.from(byName.values()),
  };
}

// Never persist a pointer or device coordinate. Only the nearest named place
// in the chosen country can be selected, and never across a large gap.
export function nearestTown(towns: Town[], point: Point) {
  let best = 50 / 6371;
  let match: Town | undefined;
  for (const town of towns) {
    if (Math.abs(town[2] - point[1]) > 0.46) continue;
    const distance = geoDistance(point, [town[1], town[2]]);
    if (distance < best) {
      best = distance;
      match = town;
    }
  }
  return match;
}

// Centre on the selected country when a bin has no known town yet.
// A trimmed extent avoids zooming out for a remote island or territory.
export function countryView(towns: Town[]) {
  if (!towns.length) return { centre: [30, 26] as Point, zoom: 1 };
  const xs = towns.map((t) => t[1]).sort((a, b) => a - b);
  const ys = towns.map((t) => t[2]).sort((a, b) => a - b);
  const low = Math.floor(towns.length * 0.05);
  const high = towns.length - 1 - low;
  const centre: Point = [(xs[low]! + xs[high]!) / 2, (ys[low]! + ys[high]!) / 2];
  const span = Math.max(ys[high]! - ys[low]!, (xs[high]! - xs[low]!) * 0.55);
  return { centre, zoom: Math.max(1, Math.min(28, 82 / Math.max(1, span))) };
}
