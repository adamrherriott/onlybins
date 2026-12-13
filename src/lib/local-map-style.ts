import type { FeatureLike } from "ol/Feature";
import { Style, Text, Stroke, Fill } from "ol/style";
import { mapColours } from "./map-colours";

// Decode only the Shortbread layers used by our map. Amenity,
// building, shop, address and transport symbols aren't part of this map.
export const localLayers = [
  "land",
  "ocean",
  "water_polygons",
  "water_lines",
  "streets",
  "street_labels",
  "place_labels",
];

function area(color: string, zIndex: number) {
  return new Style({ fill: new Fill({ color }), zIndex });
}
function line(color: string, width: number, zIndex: number) {
  return new Style({
    stroke: new Stroke({ color, width, lineJoin: "round", lineCap: "round" }),
    zIndex,
  });
}
const water = area(mapColours.water, 1);
const parks = area("#f1c8d0", 0);
const river = line(mapColours.water, 2.5, 2);
const main = new Set(["motorway", "trunk", "primary"]);
const secondary = new Set(["secondary", "tertiary"]);
const minor = new Set(["unclassified", "residential", "living_street", "pedestrian"]);
const green = new Set(["park", "wood", "forest", "grass", "garden", "recreation_ground"]);
const roads = [1, 1.5, 2.4, 3.6].map((scale) => ({
  major: [line(mapColours.boundary, 3.8 * scale, 8), line("#ffafbf", 2.1 * scale, 9)],
  other: [line("#ed9fb2", 2.9 * scale, 6), line(mapColours.halo, 1.7 * scale, 7)],
  small: line("#edb6c2", 1.25 * scale, 5),
}));
const labels = new Map<string, Style>();
function label(text: string, size: number, road: boolean) {
  const key = size + ":" + text;
  const previous = labels.get(key);
  if (previous) return previous;
  const style = new Style({
    zIndex: road ? 10 : size,
    text: new Text({
      text,
      font: road ? '600 11px "DM Sans", sans-serif' : "600 " + size + 'px "Fredoka", sans-serif',
      placement: road ? "line" : "point",
      fill: new Fill({ color: road ? "#79445d" : mapColours.place }),
      stroke: new Stroke({ color: mapColours.halo, width: road ? 3 : 4 }),
      padding: road ? [6, 14, 6, 14] : [22, 40, 22, 40],
      overflow: !road,
      maxAngle: Math.PI / 7,
    }),
  });
  if (labels.size > 600) labels.clear();
  labels.set(key, style);
  return style;
}

export function localStyle(
  feature: FeatureLike,
  resolution: number,
  town?: { name: string; centre: number[] },
) {
  const layer = feature.get("layer");
  const kind = feature.get("kind");
  switch (layer) {
    case "ocean":
    case "water_polygons":
      return water;
    case "water_lines":
      return kind === "river" || kind === "canal" ? river : undefined;
    case "land":
      return green.has(kind) ? parks : undefined;
    case "streets": {
      if (resolution > 700) return;
      const tier = roads[resolution > 20 ? 0 : resolution > 6 ? 1 : resolution > 2 ? 2 : 3]!;
      if (main.has(kind)) return tier.major;
      if (kind === "secondary" || (kind === "tertiary" && resolution < 42)) return tier.other;
      if (resolution < 8 && minor.has(kind)) return tier.small;
      return;
    }
    case "place_labels": {
      const text = feature.get("name_en") || feature.get("name");
      if (!text) return;
      if (resolution > 700) {
        if (kind === "country") return label(text, 16, false);
        if (resolution < 3500 && (kind === "city" || kind === "capital"))
          return label(text, 14, false);
        return;
      }
      // The town-only badge already labels this area.
      if (town) {
        const at = feature.getGeometry()?.getExtent();
        if (
          at &&
          Math.abs(at[0]! - town.centre[0]!) < resolution * 105 &&
          Math.abs(at[1]! - town.centre[1]!) < resolution * 48
        )
          return;
        if (
          text === town.name &&
          at &&
          Math.hypot(at[0]! - town.centre[0]!, at[1]! - town.centre[1]!) < resolution * 400
        )
          return;
      }
      if (kind === "city" || kind === "capital") return label(text, 19, false);
      if (kind === "town") return label(text, 16, false);
      if ((resolution < 44 && kind === "village") || (resolution < 22 && kind === "suburb"))
        return label(text, 14, false);

      return;
    }
    case "street_labels": {
      if (resolution > 20 || !(main.has(kind) || (resolution < 5 && secondary.has(kind)))) return;
      const text = feature.get("name_en") || feature.get("name") || feature.get("ref");
      if (text) return label(text, 11, true);
      return;
    }
    default:
      return;
  }
}
