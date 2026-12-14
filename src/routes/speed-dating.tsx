import { createFileRoute } from "@tanstack/react-router";
import { SpeedDating } from "@/components/speed-dating";
import { PageHeading } from "@/components/onlybins";
import { pageHead } from "@/lib/bins";
export const Route = createFileRoute("/speed-dating")({
  head: () =>
    pageHead("Speed Dating", "Two bins. One love. No commitment.", { path: "/speed-dating" }),
  component: () => (
    <>
      <PageHeading title="Speed Dating" subtitle="Two bins. One love. No commitment." />
      <SpeedDating />
    </>
  ),
});
