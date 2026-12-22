// Keep the worldwide gazetteer out of the Worker and initial page bundle.
// Each map visit only needs the countries represented in approved uploads.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const cities = require("cities.json");
const areas = new Map(
  [...require("cities.json/admin1"), ...require("cities.json/admin2")].map(({ code, name }) => [
    code,
    name,
  ]),
);
const output = new URL("../public/map-places/", import.meta.url);
mkdirSync(output, { recursive: true });
const countries = new Map();
// Share the ISO alpha-2 names (plus XK) with the public collection routes.
const labels = require("../src/lib/country-names.json");

// A regional qualifier lets the same public town and country reproduce the pin
// on every device. Leave genuinely ambiguous names out of the picker.
function placeKey(name) {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/['’.]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
for (const { name, country, lng, lat, admin1, admin2 } of cities) {
  if (!Object.hasOwn(labels, country)) continue;
  if (!countries.has(country)) countries.set(country, new Map());
  const names = countries.get(country);
  const key = placeKey(name);
  if (!names.has(key)) names.set(key, new Map());
  const area = country + "." + admin1;
  const x = +Number(lng).toFixed(2),
    y = +Number(lat).toFixed(2);
  names.get(key).set(x + "," + y, {
    name,
    x,
    y,
    region: areas.get(area),
    county: areas.get(area + "." + admin2),
  });
}

function qualifiedNames(group) {
  const places = [...group.values()];
  if (places.length === 1) return places.map(({ name, x, y }) => [name, x, y]);
  for (const describe of [
    (p) => p.region,
    (p) => p.county,
    (p) => [p.county, p.region].filter(Boolean).join(", "),
  ]) {
    const regions = places.map(describe);
    if (regions.every(Boolean) && new Set(regions.map(placeKey)).size === places.length) {
      return places.map(({ name, x, y }, i) => [name + ", " + regions[i], x, y]);
    }
  }
  return [];
}

const write = (name, data) => writeFileSync(new URL(name + ".json", output), JSON.stringify(data));
const names = {};
// A single, coarse index lets a phone look up neighbouring countries without
// requesting a URL containing the photo coordinates or loading every town.
const cells = {};
for (const [code, groups] of countries) {
  names[code] = labels[code];
  const rows = [...groups.values()].flatMap(qualifiedNames);
  const keys = new Set(),
    conflicts = new Set();
  for (const [name] of rows) {
    const key = placeKey(name);
    if (keys.has(key)) conflicts.add(key);
    keys.add(key);
  }
  const unique = rows.filter(([name]) => name.length <= 80 && !conflicts.has(placeKey(name)));
  write(code, unique);
  const occupied = new Set(
    unique.map(([, x, y]) => Math.floor((y + 90) / 2) * 180 + (Math.floor((x + 180) / 2) % 180)),
  );
  for (const cell of occupied) (cells[cell] ??= []).push(code);
}
write("index", names);
write("country-cells", cells);
