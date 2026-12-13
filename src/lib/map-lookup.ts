import { geoDistance } from "d3-geo";
import type { QueryClient } from "@tanstack/react-query";
import { nearestTown } from "./location-picker";
import { publicPin } from "./map-pins";
import { countryCells, countryIndex, countryTowns, type Point } from "./map-places";

// Always use the same cell for a repeat photo. Half a cell is at most 67 m
// on either axis, so even a corner is less than 96 m from the public point.
// Round before doing the town lookup or returning anything to the UI.
export function approximatePoint([lon, lat]: Point): Point {
  const centre = (value: number) => (Math.floor(value / 0.0012) + 0.5) * 0.0012;
  return publicPin.parse([Math.min(179.9994, centre(lon)), centre(lat)]);
}

const radiusKm = 25;

// Check all two-degree cells overlapping the search radius, including cells
// across the date line. The index only identifies which town lists to try.
export function nearbyCountries([x, y]: Point, cells: Record<number, string[]>) {
  const dy = radiusKm / 110;
  const dx = dy / Math.cos(((Math.abs(y) + dy) * Math.PI) / 180);
  const codes = new Set<string>();
  for (let row = Math.floor((y + 90 - dy) / 2); row <= Math.floor((y + 90 + dy) / 2); row++) {
    for (let col = Math.floor((x + 180 - dx) / 2); col <= Math.floor((x + 180 + dx) / 2); col++) {
      const cell = row * 180 + ((col + 180) % 180);
      for (const code of cells[cell] ?? []) codes.add(code);
    }
  }
  return [...codes];
}

export async function townForPoint(point: Point, cache?: QueryClient) {
  // Cache the public lists, never the coordinates a person is choosing.
  const read = <T>(name: string, queryFn: () => Promise<T>) =>
    cache
      ? cache.fetchQuery({
          queryKey: ["map-index", name],
          queryFn,
          staleTime: Infinity,
          retry: false,
        })
      : queryFn();
  const [cells, names] = await Promise.all([
    read("cells", countryCells),
    read("names", countryIndex),
  ]);
  const matches = await Promise.all(
    nearbyCountries(point, cells).map(async (code) => {
      const country = names[code];
      if (!country) return;
      const town = nearestTown(await read(code, () => countryTowns(code)), point, radiusKm);
      if (!town) return;
      const [city, x, y] = town;
      return { city, country, distance: geoDistance(point, [x, y]) * 6371 };
    }),
  );
  const [best, second] = matches.filter((m) => !!m).sort((a, b) => a.distance - b.distance);
  // Near a border, leave both fields for the uploader if the choice is unclear.
  if (!best || (second && second.distance - best.distance < 2)) return null;
  return { city: best.city, country: best.country };
}
