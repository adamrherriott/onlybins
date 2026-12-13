import { geoDistance, geoOrthographic } from "d3-geo";
import type { Place, Point } from "./map-places";

export type Camera = { centre: Point; zoom: number };
export type Size = { width: number; height: number };
export type Pin = { x: number; y: number; places: Place[]; count: number };
export const home: Camera = { centre: [18, 23], zoom: 1 };
export const maxZoom = 180;
export const degrees = 180 / Math.PI;

// OpenLayers uses logarithmic Mercator levels. Match metres per pixel at
// the centre of the globe, taking screen size and latitude into account.
// Leave a level between crossings so a small reversal doesn't switch twice.
export const returnToGlobeZoom = 7;
function localScale(centre: Point, size: Size) {
  const radius = project({ centre, zoom: 1 }, size).scale();
  return (2 * Math.PI * radius * Math.cos(centre[1] / degrees)) / 256;
}

export function enterLocal(view: Camera, size: Size): Camera | undefined {
  if (!size.width || !size.height || Math.abs(view.centre[1]) > 85.05112) return;
  const zoom = Math.log2(view.zoom * localScale(view.centre, size));
  const threshold = returnToGlobeZoom + 1;
  if (zoom < threshold && view.zoom < maxZoom) return;
  return { centre: view.centre, zoom: Math.max(zoom, threshold) };
}

export function globeZoomAtLocalScale(view: Camera, size: Size) {
  return 2 ** view.zoom / localScale(view.centre, size);
}

export function enterGlobe(view: Camera, size: Size): Camera {
  const scale = globeZoomAtLocalScale(view, size);
  return camera(...view.centre, Math.min(scale, maxZoom / 1.5));
}

export function wrap(angle: number) {
  return ((((angle + 180) % 360) + 360) % 360) - 180;
}
export function camera(lon: number, lat: number, zoom: number): Camera {
  return {
    centre: [wrap(lon), Math.max(-90, Math.min(90, lat))],
    zoom: Math.max(1, Math.min(maxZoom, zoom)),
  };
}

export function project(view: Camera, { width, height }: Size) {
  const [lon, lat] = view.centre;
  return geoOrthographic()
    .translate([width / 2, height / 2])
    .scale(Math.max(1, Math.min(width - 42, height - 78) / 2) * view.zoom)
    .rotate([-lon, -lat])
    .clipExtent([
      [0, 0],
      [width, height],
    ])
    .precision(0.45);
}

export function pan(view: Camera, radius: number, dx: number, dy: number) {
  const [lon, lat] = view.centre;
  return camera(
    lon - (dx * degrees) / radius / Math.max(0.18, Math.cos(lat / degrees)),
    lat + (dy * degrees) / radius,
    view.zoom,
  );
}

// Zoom towards the touched point, including when it is across the date line.
export function zoomAt(view: Camera, size: Size, factor: number, point?: Point) {
  const [lon, lat] = view.centre;
  const next = camera(lon, lat, view.zoom * factor);
  if (!point || next.zoom === view.zoom) return next;
  const before = project(view, size);
  const after = project(next, size);
  const distance = Math.hypot(point[0] - size.width / 2, point[1] - size.height / 2);
  if (distance >= Math.min(before.scale(), after.scale())) return next;
  const from = before.invert?.(point);
  const to = after.invert?.(point);
  if (!from || !to) return next;
  return camera(lon + wrap(from[0] - to[0]), lat + from[1] - to[1], next.zoom);
}

export function frame(places: Place[], currentZoom = 1): Camera {
  const first = places[0];
  if (!first) return home;
  const [lon, lat] = first.coordinates;
  if (places.length === 1) return camera(lon, lat, Math.max(7, currentZoom));
  const longitudes = places.map((p) => wrap(p.coordinates[0] - lon));
  const latitudes = places.map((p) => p.coordinates[1]);
  const centre: Point = [
    wrap(lon + (Math.min(...longitudes) + Math.max(...longitudes)) / 2),
    (Math.min(...latitudes) + Math.max(...latitudes)) / 2,
  ];
  const span = Math.max(...places.map((p) => geoDistance(centre, p.coordinates)));
  return camera(...centre, Math.max(currentZoom * 1.8, 0.66 / Math.max(0.001, span)));
}

export function pinsFor(
  places: Place[],
  view: Camera,
  size: Size,
  selected?: Place,
  featured?: Place,
) {
  const projection = project(view, size);
  const pins: Pin[] = [];
  // Put the chosen place at the front and keep it distinct from its neighbours.
  const first = selected ?? featured;
  const ordered = first ? [first, ...places.filter((p) => p !== first)] : places;
  for (const place of ordered) {
    // Projecting a point directly doesn't apply the hemisphere clip used by geoPath.
    if (geoDistance(view.centre, place.coordinates) > Math.PI / 2) continue;
    const position = projection(place.coordinates);
    if (!position) continue;
    const [x, y] = position;
    if (x < 0 || x > size.width || y < 0 || y > size.height) continue;
    // Declutter around the selected label without inflating its bin count.
    const active = pins[0];
    if (
      selected &&
      active?.places[0] === selected &&
      (Math.hypot(active.x - x, active.y - y) < 51 ||
        (Math.abs(active.x - x) < 72 && y > active.y && y < active.y + 74))
    )
      continue;
    const near = pins.find(
      (pin) => Math.hypot(pin.x - x, pin.y - y) < (pin.places[0] === featured ? 52 : 44),
    );
    if (near) {
      near.places.push(place);
      near.count += place.bins.length;
    } else {
      pins.push({ x, y, places: [place], count: place.bins.length });
    }
  }
  // On the world view keep the featured town on its exact anchor. Fan out
  // the neighbouring group only when there is room for a separate tap target.
  const group = pins[0];
  if (featured && group?.places[0] === featured && group.places.length > 1) {
    const offsets: Point[] = [
      [-43, -37],
      [52, -37],
      [-48, 16],
      [48, 16],
    ];
    for (const [dx, dy] of offsets) {
      const x = group.x + dx,
        y = group.y + dy;
      if (x < 22 || y < 35 || x > size.width - 22 || y > size.height - 56) continue;
      if (pins.some((pin) => Math.hypot(pin.x - x, pin.y - y) < 46)) continue;
      const others = group.places.splice(1);
      pins.push({ x, y, places: others, count: group.count - featured.bins.length });
      group.count = featured.bins.length;
      break;
    }
  }
  return pins;
}
