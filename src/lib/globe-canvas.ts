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
import { mapColours } from "./map-colours";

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
    if (x < 20 || y < 28 || x > width - 20 || y > height - 65) return;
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
  context.font =
    view.zoom < 20 ? '600 11px "DM Sans", sans-serif' : '600 14px "Fredoka", sans-serif';
  context.lineWidth = view.zoom < 20 ? 2.5 : 4;
  context.lineJoin = "round";
  context.strokeStyle = mapColours.halo;
  context.fillStyle = mapColours.place;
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
  const light = (base: string, highlight: string, shade: string, rim: string) => {
    // The full sphere has depth. As we zoom in, its centre fills the screen
    // with the exact flat colour used by the corresponding street-map layer.
    if (view.zoom >= 12) return base;
    const gradient = context.createRadialGradient(x - 0.27 * r, y - 0.58 * r, 0, x, y, r);
    gradient.addColorStop(0, highlight);
    gradient.addColorStop(0.32, base);
    gradient.addColorStop(0.47, base);
    gradient.addColorStop(0.71, shade);
    gradient.addColorStop(1, rim);
    return gradient;
  };
  // Ground the globe with a soft shadow that disappears as the map fills the view.
  if (view.zoom < 1.16) {
    context.save();
    context.translate(x - r * 0.07, y + r * 0.96);
    context.scale(r, r * 0.11);
    const shadow = context.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, "rgba(72, 27, 45, .32)");
    shadow.addColorStop(0.52, "rgba(96, 42, 67, .13)");
    shadow.addColorStop(1, "rgba(113, 45, 60, 0)");
    context.globalAlpha = Math.min(1, (1.16 - view.zoom) / 0.16);
    context.fillStyle = shadow;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  }
  context.save();
  sphere();
  context.clip();
  context.fillStyle = light(mapColours.water, "#fffdf7", "#f9efe5", "#e2ccba");
  context.fillRect(0, 0, width, height);
  if (view.zoom < 5) {
    context.beginPath();
    path(grid);
    context.lineWidth = 0.65;
    context.globalAlpha = Math.min(1, (5 - view.zoom) / 3);
    context.strokeStyle = "rgba(154, 98, 78, .25)";
    context.stroke();
    context.globalAlpha = 1;
  }

  context.beginPath();
  path(atlas.land);
  context.fillStyle = light(mapColours.land, "#ffe9ea", "#ffcbd4", "#f59aae");
  context.fill();
  context.lineWidth = 0.7;
  context.strokeStyle = mapColours.boundary;
  context.stroke();
  context.beginPath();
  path(atlas.borders);
  context.lineWidth = view.zoom > 2 ? 1.2 : 0.75;
  context.stroke();

  const glow = context.createLinearGradient(x, y - r, x, y + r);
  glow.addColorStop(0, "rgba(255, 249, 242, .60)");
  glow.addColorStop(0.42, "rgba(255, 249, 242, 0)");
  glow.addColorStop(0.83, "rgba(138, 78, 67, 0)");
  glow.addColorStop(1, "rgba(136, 85, 54, .16)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  const edge = context.createRadialGradient(x, y, 0.84 * r, x, y, r);
  edge.addColorStop(0, "rgba(255, 252, 241, 0)");
  edge.addColorStop(0.88, "rgba(255, 252, 241, .18)");
  edge.addColorStop(1, "rgba(255, 245, 241, .64)");
  context.fillStyle = edge;
  context.fillRect(0, 0, width, height);
  if (towns && view.zoom > 2) drawLabels(context, projection, view, size, atlas, pins, towns);
  context.restore();
  sphere();
  context.strokeStyle = "rgba(178, 89, 108, .21)";
  context.lineWidth = 0.9;
  context.stroke();
}
