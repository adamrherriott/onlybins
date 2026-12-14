import { createFileRoute, notFound } from "@tanstack/react-router";
import { BadgeIcon } from "@/components/achievements";
import { PageHeading } from "@/components/onlybins";

const designs = [
  { name: "Love at First Swipe", symbol: "heart", goal: 1, rule: "Give your first Discover love." },
  { name: "First Base", symbol: "heart", goal: 10, rule: "Give ten Discover loves." },
  { name: "Serial Dater", symbol: "heart", goal: 100, rule: "Give 100 Discover loves." },
  {
    name: "Popped Your Bin Cherry",
    symbol: "camera",
    goal: 1,
    rule: "Get your first bin approved.",
  },
  { name: "Bin There, Done That", symbol: "camera", goal: 10, rule: "Get ten bins approved." },
  { name: "The Bin Daddy", symbol: "camera", goal: 100, rule: "Get 100 bins approved." },
  {
    name: "Love Without Borders",
    symbol: "globe",
    goal: 3,
    rule: "Get bins approved in three countries.",
  },
  {
    name: "Most Eligible Bin",
    symbol: "date-eligible",
    goal: 1,
    rule: "Top the weekly Speed Dating Binboard.",
  },
  { name: "Simply the Bin-est", symbol: "crown", goal: 1, rule: "Win Bin of the Week." },
  {
    name: "Wheelie Into You",
    symbol: "flame",
    goal: 7,
    rule: "Be active on seven consecutive UK days.",
  },
];
export const Route = createFileRoute("/badge-preview")({
  beforeLoad: () => {
    if (import.meta.env.VITE_ONLYBINS_ISOLATED_TEST !== "true") throw notFound();
  },
  head: () => ({
    meta: [{ title: "Badge designs · OnlyBins preview" }, { name: "robots", content: "noindex" }],
  }),
  component: BadgePreview,
});
function BadgePreview() {
  return (
    <>
      <PageHeading
        title="Badge designs"
        subtitle="Each symbol follows a different kind of achievement. The number shows the milestone."
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {designs.map((b) => (
          <article key={b.name} className="flex items-center gap-3 rounded-xl border bg-card p-3">
            <BadgeIcon badge={b} />
            <div>
              <h2 className="font-bold">{b.name}</h2>
              <p className="text-sm">{b.rule}</p>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
