// Illustrative places for an empty isolated preview, never written to Supabase.
import type { MapBin } from "./map-places";
import lisbon from "@/assets/lisbon-bin.jpg";
import amsterdam from "@/assets/amsterdam-bin.jpg";
import copenhagen from "@/assets/copenhagen-bin.jpg";

const examples = [
  ["Amsterdam", "Netherlands", "Canal crush", amsterdam],
  ["Copenhagen", "Denmark", "Danish delight", copenhagen],
  ["Lisbon", "Portugal", "Love at first site", lisbon],
  ["Bangkok", "Thailand", "Take me out"],
  ["Bangkok", "Thailand", "Single-stream and ready to mingle"],
  ["London", "UK", "Mind the scrap"],
  ["Windsor", "England", "By royal appointment"],
  ["Cape Town", "South Africa", "A fine recycling romance"],
  ["Warsaw", "Poland", "Bin there"],
  ["Beijing", "China", "A perfect match"],
  ["New York", "USA", "The big apple core"],
  ["Auckland", "New Zealand", "Love down under"],
  ["Rio de Janeiro", "Brazil", "Summer fling"],
] as const;
export const sampleBins: (MapBin & { image?: string | undefined })[] = examples.map(
  ([city, country, title, image], index) => ({
    city,
    country,
    title,
    image,
    // A fictional example on a public square in the isolated demo.
    ...(city === "Amsterdam" ? { pin: [4.8936, 52.3731] as [number, number] } : {}),
    id: "sample-" + index,
    category: "recycling",
  }),
);
