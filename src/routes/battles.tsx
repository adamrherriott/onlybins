import { createFileRoute } from "@tanstack/react-router";
import { BattleArchive, BattleBanner } from "@/components/battles";
import { PageHeading } from "@/components/onlybins";

export const Route = createFileRoute("/battles")({
  head: () => ({ meta: [{ title: "Bin Battles · OnlyBins" }] }),
  component: Battles,
});

function Battles() {
  return (
    <>
      <PageHeading title="Bin Battles" subtitle="Two bins. One date with destiny." />
      <BattleBanner dedicated />
      <BattleArchive />
    </>
  );
}
