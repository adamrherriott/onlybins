import { createFileRoute, notFound } from "@tanstack/react-router";
import { BadgeIcon } from "@/components/achievements";
import { PageHeading } from "@/components/onlybins";

const designs = [
  { name: "Love at First Swipe", symbol: "heart", rule: "Give your first Discover love." },
  { name: "Popped Your Bin Cherry", symbol: "cherry", rule: "Get your first bin approved." },
  { name: "Love Without Borders", symbol: "globe", rule: "Get bins approved in three countries." },
  { name: "Love at First Fight", symbol: "battle", rule: "Win a Bin Battle. Joint wins count." },
  { name: "Simply the Bin-est", symbol: "crown", rule: "Win Bin of the Week." },
  { name: "Wheelie Into You", symbol: "flame", rule: "Be active on seven consecutive UK days." },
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
        subtitle="Six proposed badges, shown at the size they appear on your profile."
      />
      <div className="grid gap-3 sm:grid-cols-2">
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
