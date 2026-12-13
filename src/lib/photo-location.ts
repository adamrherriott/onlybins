import { geoDistance } from "d3-geo";
import { createReader } from "exifreader/core";
import { jpeg, png, webp } from "exifreader/formats";
import { gps } from "exifreader/groups";
import { GPSLatitudeRef, GPSLongitudeRef, GPSStatus } from "exifreader/tags/exif";
import { nearestTown } from "./location-picker";
import { publicPin } from "./map-pins";
import { countryCells, countryIndex, countryTowns, type Point } from "./map-places";

// Loaded only after the uploader chooses a file. Neither the file nor its
// coordinates are passed to a geocoder, browser location API or storage.
const reader = createReader({
  formats: [jpeg, png, webp],
  groups: [gps],
  tags: [GPSLatitudeRef, GPSLongitudeRef, GPSStatus],
});

export type PhotoLocation = { city: string; country: string; point: Point };

// Always use the same cell for a repeat photo. Half a cell is at most 67 m
// on either axis, so even a corner is less than 96 m from the public point.
// Round before doing the town lookup or returning anything to the UI.
export function photoPin([lon, lat]: Point): Point {
  const centre = (value: number) => (Math.floor(value / 0.0012) + 0.5) * 0.0012;
  return publicPin.parse([Math.min(179.9994, centre(lon)), centre(lat)]);
}

export async function photoPoint(data: ArrayBuffer): Promise<Point | null> {
  try {
    const { gps, exif } = await reader.load(data);
    if (!gps || exif?.GPSStatus?.value[0] === "V") return null;
    if (
      !/^[NS]$/.test(exif?.GPSLatitudeRef?.value[0] ?? "") ||
      !/^[EW]$/.test(exif?.GPSLongitudeRef?.value[0] ?? "")
    )
      return null;
    const result = publicPin.safeParse([gps.Longitude, gps.Latitude]);
    if (!result.success || result.data.every((n) => n === 0)) return null;
    return photoPin(result.data);
  } catch {
    // Missing or unreadable EXIF must never prevent a normal photo upload.
    return null;
  }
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

async function photoTown(point: Point) {
  const [cells, names] = await Promise.all([countryCells(), countryIndex()]);
  const matches = await Promise.all(
    nearbyCountries(point, cells).map(async (code) => {
      const country = names[code];
      if (!country) return;
      const town = nearestTown(await countryTowns(code), point, radiusKm);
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

export async function suggestLocation(file: File): Promise<PhotoLocation | null> {
  const point = await photoPoint(await file.arrayBuffer());
  if (!point) return null;
  const town = await photoTown(point).catch(() => null);
  return { city: town?.city ?? "", country: town?.country ?? "", point };
}
