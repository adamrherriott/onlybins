import { publicPin } from "./map-pins";
import type { Point } from "./map-places";

export function mapArea(area?: { latitude?: unknown; longitude?: unknown }): Point | null {
  if (!area) return null;
  const coarse = (value: unknown) => {
    if (typeof value !== "string" || !value.trim()) return;
    return Math.round(Number(value) * 10) / 10;
  };
  const parsed = publicPin.safeParse([coarse(area.longitude), coarse(area.latitude)]);
  return parsed.success && parsed.data.some((n) => n !== 0) ? parsed.data : null;
}
