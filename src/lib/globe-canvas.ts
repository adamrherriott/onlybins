import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import {
  geoArea,
  geoCentroid,
  geoContains,
  geoGraticule,
  geoPath,
  geoDistance,
  type GeoProjection,
} from "d3-geo";
import overviewUrl from "world-atlas/countries-110m.json?url";
import detailUrl from "world-atlas/countries-50m.json?url";
import type { Town } from "./map-places";
import { project, wrap, type Camera, type Size, type Pin } from "./globe";

type Earth = Topology<{
  land: GeometryCollection;
  countries: GeometryCollection<{ name: string }>;
}>;

export async function loadAtlas(detail: boolean) {
  const response = await fetch(detail ? detailUrl : overviewUrl);
  if (!response.ok) throw new Error("Couldn’t load the globe.");
  const earth: Earth = await response.json();
  return {
    names: feature(earth, earth.objects.countries)
      .features.flatMap((country) => {
        // Overseas territories can pull the centroid into a different country.
        const shape = country.geometry;
        const parts =
          shape.type === "MultiPolygon"
            ? shape.coordinates.map((coordinates) => ({ type: "Polygon" as const, coordinates }))
            : [shape];
        const main = parts
          .map((part) => ({ part, area: geoArea(part) }))
          .sort((a, b) => b.area - a.area)[0];
        if (!main) return [];
        const point = geoCentroid(main.part);
        if (!geoContains(main.part, point)) return [];
        return [{ point, text: country.properties.name, area: main.area }];
      })
      .sort((a, b) => b.area - a.area),
    land: feature(earth, earth.objects.land),
    borders: mesh(earth, earth.objects.countries, (a, b) => a !== b),
  };
}

// Keep labels away from pin targets and controls. At close range use the same
// self-hosted town data as the location matcher for local context.
function drawLabels(
  context: CanvasRenderingContext2D,
  projection: GeoProjection,
  view: Camera,
  size: Size,
  atlas: Awaited<ReturnType<typeof loadAtlas>>,
  pins: Pin[],
  towns: Town[],
) {
  const { width, height } = size;
  const occupied = pins.map((p) => ({ x: p.x, y: p.y, half: 52 }));
  function label(name: string, lng: number, lat: number, town: boolean) {
    if (geoDistance(view.centre, [lng, lat]) > Math.PI / 2) return;
    const point = projection([lng, lat]);
    if (!point) return;
    const [x, y] = point;
    if (
      x < 20 ||
      y < 28 ||
      x > width - 20 ||
      y > height - 38 ||
      (x > width - 108 && y > height - 170)
    )
      return;
    const half = context.measureText(name).width / 2 + 11;
    if (
      x < half ||
      x > width - half ||
      occupied.some(
        (other) => Math.abs(x - other.x) < half + other.half && Math.abs(y - other.y) < 48,
      )
    )
      return;
    occupied.push({ x, y, half });
    if (town) {
      context.beginPath();
      context.arc(x, y - 9, 2, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeText(name, x, y + 6);
    context.fillText(name, x, y + 6);
  }
  context.font = '600 11px "DM Sans", sans-serif';
  context.lineWidth = 2.5;
  context.lineJoin = "round";
  context.strokeStyle = "oklch(0.97 0.03 24 / 0.58)";
  context.fillStyle = "oklch(0.33 0.08 322 / 0.84)";
  context.textAlign = "center";
  if (view.zoom < 20) {
    for (const { point, area, text } of atlas.names) {
      if (area * projection.scale() ** 2 < 1900) break;
      label(text, ...point, false);
    }
  } else {
    const [lon, lat] = view.centre;
    const radius = (Math.hypot(width, height) * 32) / projection.scale();
    const longitudeSpan =
      radius / Math.max(0.01, Math.cos(((Math.abs(lat) + radius) * Math.PI) / 180));
    for (const [name, x, y] of towns) {
      if (Math.abs(y - lat) <= radius && Math.abs(wrap(x - lon)) <= longitudeSpan)
        label(name, x, y, true);
    }
  }
}

const grid = geoGraticule().step([15, 15])();
export function drawGlobe(
  canvas: HTMLCanvasElement,
  size: Size,
  view: Camera,
  atlas: Awaited<ReturnType<typeof loadAtlas>>,
  pins: Pin[],
  towns: Town[] | null,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const { width, height } = size;
  const w = Math.round(width * ratio),
    h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  const projection = project(view, size);
  const path = geoPath(projection, context);
  const x = width / 2,
    y = height / 2,
    r = projection.scale();
  const sphere = () => {
    context.beginPath();
    context.arc(x, y, r, 0, 2 * Math.PI);
  };
  const light = (a: string, b: string, c: string) => {
    const gradient = context.createRadialGradient(x - 0.36 * r, y - 0.45 * r, 0, x, y, r);
    gradient.addColorStop(0, a);
    gradient.addColorStop(0.76, b);
    gradient.addColorStop(1, c);
    return gradient;
  };
  context.save();
  sphere();
  context.clip();
  context.fillStyle = light("oklch(0.70 0.13 292)", "oklch(0.49 0.14 294)", "oklch(0.39 0.11 293)");
  context.fillRect(0, 0, width, height);
  context.beginPath();
  path(grid);
  context.lineWidth = 0.65;
  context.strokeStyle = "oklch(1 0 0 / 0.19)";
  context.stroke();

  context.beginPath();
  path(atlas.land);
  context.fillStyle = light("oklch(0.91 0.085 39)", "oklch(0.81 0.134 6)", "oklch(0.65 0.176 353)");
  context.fill();
  context.lineWidth = 0.7;
  context.strokeStyle = "oklch(1 0 0 / 0.52)";
  context.stroke();
  context.beginPath();
  path(atlas.borders);
  context.lineWidth = view.zoom > 2 ? 1.2 : 0.75;
  context.strokeStyle = "oklch(0.4 0.13 340 / 0.49)";
  context.stroke();

  const edge = context.createRadialGradient(x, y, 0.82 * r, x, y, r);
  edge.addColorStop(0, "transparent");
  edge.addColorStop(0.86, "oklch(0.23 0.09 310 / 0.12)");
  edge.addColorStop(1, "oklch(0.91 0.066 338 / 0.54)");
  context.fillStyle = edge;
  context.fillRect(0, 0, width, height);
  if (towns && view.zoom > 2) drawLabels(context, projection, view, size, atlas, pins, towns);
  context.restore();
  sphere();
  context.strokeStyle = "oklch(0.92 0.074 335 / 0.85)";
  context.lineWidth = 1.4;
  context.stroke();
}
