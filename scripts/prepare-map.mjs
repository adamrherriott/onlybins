// Keep the worldwide gazetteer out of the Worker and initial page bundle.
// Each map visit only needs the countries represented in approved uploads.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const cities = createRequire(import.meta.url)("cities.json");
const output = new URL("../public/map-places/", import.meta.url);
mkdirSync(output, { recursive: true });
const countries = new Map();
const labels = new Intl.DisplayNames(["en-GB"], { type: "region" });

for (const { name, country, lng, lat } of cities) {
  if (!/^[A-Z]{2}$/.test(country)) continue;
  if (!countries.has(country)) countries.set(country, []);
  countries.get(country).push([name, +Number(lng).toFixed(2), +Number(lat).toFixed(2)]);
}

const write = (name, data) => writeFileSync(new URL(name + ".json", output), JSON.stringify(data));
const names = {};
for (const [code, rows] of countries) {
  names[code] = labels.of(code);
  write(code, rows);
}
write("index", names);
