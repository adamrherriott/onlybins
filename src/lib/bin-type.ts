import { categories } from "@/lib/bins";

export const UNLOCK_VOTES = 20;
export const CATEGORY_MIN = 5;
export const DATE_WEIGHT = 0.5;

export const personalities = {
  recycling: {
    name: "The Recycling Romantic",
    description:
      "You like your bins organised, environmentally conscious and emotionally available.",
  },
  general_waste: {
    name: "The Dirty Dater",
    description: "You like a little rubbish in your love life. No sorting required.",
  },
  food_waste: {
    name: "The Compost Casanova",
    description: "Your ideal date is down to earth and full of good leftovers.",
  },
  multi_stream: {
    name: "The Commitment Dodger",
    description: "Why settle for one stream when you can have them all?",
  },
  bin_stores: {
    name: "The Closeted Bin Lover",
    description:
      "You’re still in the bin closet. You secretly love bins but aren’t quite ready to be out and proud. Don’t worry, your little secret is safe with us.",
  },
  bring_banks: {
    name: "The Bankable Bachelor",
    description: "You’re investing in love, one bring bank at a time.",
  },
  reverse_vending_machines: {
    name: "The Bottle Service Flirt",
    description: "You like a date that gives something back.",
  },
  bin_truck: {
    name: "The Heavy Metal Heartthrob",
    description: "Big wheels, big feelings. You like your dates with a little horsepower.",
  },
  unusual_other: {
    name: "The Freak in the Streets",
    description: "The stranger the bin, the stronger the chemistry.",
  },
  fussy: {
    name: "The Fussy Flirt",
    description:
      "You’ve got high standards and aren’t afraid to dump a bin. It’ll take something wheelie special to win your heart.",
  },
  mixed: {
    name: "The Binsexual",
    description: "No single type. You’re falling head over wheels for all sorts of rubbish.",
  },
  exploring: {
    name: "Still Playing the Field",
    description:
      "You’re keeping your options open. A few more swipes and dates might reveal your type.",
  },
} as const;

export type PersonalityKey = keyof typeof personalities;
export type CategoryEvidence = {
  category: string;
  loves: number;
  passes: number;
  dateWins: number;
  dateLosses: number;
};
export type BinTypeEvidence = {
  discoverTotal: number;
  discoverPasses: number;
  dateTotal: number;
  categories: CategoryEvidence[];
};

export function analyseBinType(data: BinTypeEvidence) {
  const scores = categories
    .map(({ value, label }) => {
      const row = data.categories.find((r) => r.category === value);
      const loves = row?.loves ?? 0,
        passes = row?.passes ?? 0;
      const wins = row?.dateWins ?? 0,
        losses = row?.dateLosses ?? 0;
      const sample = loves + passes + DATE_WEIGHT * (wins + losses);
      const score = sample ? (loves + DATE_WEIGHT * wins) / sample : null;
      return { key: value, label, sample, score, loves, passes, wins, losses };
    })
    .sort(
      (a, b) =>
        (b.score ?? -1) - (a.score ?? -1) || b.sample - a.sample || a.key.localeCompare(b.key),
    );
  const unlocked = data.discoverTotal >= UNLOCK_VOTES;
  const eligible = scores.filter(
    (s) => s.sample >= CATEGORY_MIN && s.score !== null && s.score >= 0.6,
  );
  const top = eligible[0];
  const near = top ? eligible.filter((s) => top.score! - s.score! <= 0.1 + Number.EPSILON) : [];
  const key: PersonalityKey = !unlocked
    ? "exploring"
    : data.discoverPasses * 5 >= data.discoverTotal * 4
      ? "fussy"
      : !top
        ? "exploring"
        : near.length >= 3
          ? "mixed"
          : top.key;
  return {
    unlocked,
    remaining: Math.max(0, UNLOCK_VOTES - data.discoverTotal),
    key,
    personality: personalities[key],
    scores,
  };
}
export function binTypeCaption(key: PersonalityKey) {
  const p = personalities[key];
  return `Apparently, I’m ${p.name}! 💕 ${p.description}\n\nFind your own bin type at https://onlybins.app\n\n#OnlyBins #Binfluencer`;
}
