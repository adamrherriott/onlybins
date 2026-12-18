export type PassportCountry = { code: string; name: string; region: string; required: boolean };
export type PassportStamp = PassportCountry & {
  total: number;
  cities: number;
  first_approved: string | null;
  first_submitted: string;
  complete_dates: boolean;
};
export type PassportBin = { id: string; title: string; city: string; code: string | null };
export type Passport = {
  username: string;
  totalBins: number;
  unrecognised: number;
  catalogue: PassportCountry[];
  stamps: PassportStamp[];
  bins: PassportBin[];
};
export const regions = [
  { key: "africa", label: "Africa" },
  { key: "asia", label: "Asia" },
  { key: "europe", label: "Europe" },
  { key: "north_america", label: "North America" },
  { key: "south_america", label: "South America" },
  { key: "oceania", label: "Oceania" },
] as const;
export function passportSummary(passport: Passport) {
  const visited = new Set(passport.stamps.map((s) => s.code));
  const progress = regions.map((region) => {
    const countries = passport.catalogue.filter((c) => c.required && c.region === region.key);
    return {
      ...region,
      total: countries.length,
      count: countries.filter((c) => visited.has(c.code)).length,
      visited: passport.stamps.some((s) => s.region === region.key),
      missing: countries.filter((c) => !visited.has(c.code)),
    };
  });
  return {
    progress,
    countries: passport.catalogue.filter((c) => c.required && visited.has(c.code)).length,
    total: passport.catalogue.filter((c) => c.required).length,
    cities: passport.stamps.reduce((n, s) => n + s.cities, 0),
    continents: progress.filter((p) => p.visited).length,
    antarctica: visited.has("AQ"),
  };
}
export function passportTitle(count: number) {
  if (count >= 20) return "International Bin of Mystery";
  if (count >= 10) return "Around the World in 80 Bins";
  if (count >= 5) return "Global Binfluencer";
  if (count >= 3) return "Cross-Border Casanova";
  if (count === 2) return "International Flirt";
  if (count === 1) return "Domestic Dater";
  return "Passport Virgin";
}
export function flag(code: string) {
  return /^[A-Z]{2}$/.test(code)
    ? String.fromCodePoint(...Array.from(code, (c) => 127397 + c.charCodeAt(0)))
    : "🌍";
}
export function passportDate(stamp: PassportStamp) {
  const approved = stamp.complete_dates && stamp.first_approved;
  const date = approved || stamp.first_submitted;
  return (
    (approved ? "First approved " : "Earliest submission ") +
    new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Europe/London",
    }).format(new Date(date))
  );
}
