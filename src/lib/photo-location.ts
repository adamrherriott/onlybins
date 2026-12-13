import { createReader } from "exifreader/core";
import { jpeg, png, webp } from "exifreader/formats";
import { gps, xmp } from "exifreader/groups";
import { GPSLatitudeRef, GPSLongitudeRef, GPSStatus } from "exifreader/tags/exif";
import { approximatePoint, townForPoint } from "./map-lookup";
import { publicPin } from "./map-pins";
import type { Point } from "./map-places";

// Read the chosen file on the device. The form only receives a rounded point.
const reader = createReader({
  formats: [jpeg, png, webp],
  groups: [gps],
  tags: [GPSLatitudeRef, GPSLongitudeRef, GPSStatus],
});
const xmpReader = createReader({ formats: [jpeg, png, webp], groups: [xmp] });
export type PhotoLocation = { city: string; country: string; point: Point };

function direction(value: unknown) {
  return typeof value === "string" ? value.replace(/\0/g, "").trim().toUpperCase() : "";
}

function directed(n: number | undefined, ref: string, axis: "NS" | "EW") {
  if (n === undefined || ref.length !== 1 || !axis.includes(ref)) return;
  return ref === axis[1] ? -Math.abs(n) : Math.abs(n);
}

// XMP permits degrees and decimal minutes or degrees, minutes and seconds.
// Some editors use decimal degrees with a separate reference or explicit sign.
function xmpCoordinate(value: unknown, reference: unknown, axis: "NS" | "EW") {
  if (typeof value !== "string" || value.length > 64) return;
  const match =
    /^([+-]?\d+(?:\.\d+)?)(?:\s*,\s*(\d+(?:\.\d+)?)(?:\s*,\s*(\d+(?:\.\d+)?))?)?\s*([NSEW])?$/i.exec(
      value.trim(),
    );
  if (!match) return;
  const degrees = Number(match[1]),
    minutes = Number(match[2] ?? 0),
    seconds = Number(match[3] ?? 0);
  const hemi = direction(match[4] ?? reference);
  if (!hemi && !match[2]) return degrees;
  if (degrees < 0 || minutes >= 60 || seconds >= 60) return;
  return directed(degrees + minutes / 60 + seconds / 3600, hemi, axis);
}

export async function photoPoint(data: ArrayBuffer): Promise<Point | null> {
  try {
    const { gps, exif } = await reader.load(data);
    if (direction(exif?.GPSStatus?.value[0]) === "V") return null;
    let lon, lat;
    if (gps && (gps.Latitude !== undefined || gps.Longitude !== undefined)) {
      lat = directed(gps.Latitude, direction(exif?.GPSLatitudeRef?.value[0]), "NS");
      lon = directed(gps.Longitude, direction(exif?.GPSLongitudeRef?.value[0]), "EW");
    } else {
      // Altitude alone is not a position. Only use a complete XMP pair,
      // never blend it with partial or zeroed EXIF coordinates.
      const tags = (await xmpReader.load(data)).xmp;
      if (!tags || direction(tags["GPSStatus"]?.value) === "V") return null;
      lat = xmpCoordinate(tags["GPSLatitude"]?.value, tags["GPSLatitudeRef"]?.value, "NS");
      lon = xmpCoordinate(tags["GPSLongitude"]?.value, tags["GPSLongitudeRef"]?.value, "EW");
    }
    const result = publicPin.safeParse([lon, lat]);
    if (!result.success || result.data.every((n) => n === 0)) return null;
    return approximatePoint(result.data);
  } catch {
    // Missing or unreadable EXIF must never prevent a normal photo upload.
    return null;
  }
}

export async function suggestLocation(file: File): Promise<PhotoLocation | null> {
  const point = await photoPoint(await file.arrayBuffer());
  if (!point) return null;
  const town = await townForPoint(point).catch(() => null);
  return { city: town?.city ?? "", country: town?.country ?? "", point };
}
