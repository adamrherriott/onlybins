import { geoDistance } from "d3-geo";
import { camera, home, type Camera } from "./globe";
import type { Place, Point } from "./map-places";

export function passportGlobeViews(places: Place[]): Camera[] {
  if (!places.length) return [home];
  // A static globe can hide the far side. Choose the view with most places,
  // using the opposite hemisphere as a second globe when needed.
  const candidates: Point[] = [home.centre];
  let x = 0,
    y = 0,
    z = 0;
  for (const {
    coordinates: [lon, lat],
  } of places) {
    const a = (lon * Math.PI) / 180,
      b = (lat * Math.PI) / 180;
    x += Math.cos(b) * Math.cos(a);
    y += Math.cos(b) * Math.sin(a);
    z += Math.sin(b);
  }
  if (Math.hypot(x, y, z) > 1e-8)
    candidates.push([
      (Math.atan2(y, x) * 180) / Math.PI,
      (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI,
    ]);
  for (let i = 0; i < places.length; i += Math.max(1, Math.ceil(places.length / 32)))
    candidates.push(places[i]!.coordinates);
  let best = candidates[0]!,
    bestCount = -1,
    bestDistance = Infinity;
  for (const candidate of candidates) {
    const distances = places.map((p) => geoDistance(candidate, p.coordinates));
    const visible = distances.filter((d) => d <= Math.PI / 2);
    const spread = visible.reduce((sum, d) => sum + d, 0);
    if (visible.length > bestCount || (visible.length === bestCount && spread < bestDistance)) {
      best = candidate;
      bestCount = visible.length;
      bestDistance = spread;
    }
  }
  const front = camera(...best, 1);
  return bestCount === places.length ? [front] : [front, camera(best[0] + 180, -best[1], 1)];
}
