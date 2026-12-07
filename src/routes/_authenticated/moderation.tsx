import { createFileRoute, redirect } from "@tanstack/react-router";
import { moderationTab } from "@/hooks/use-moderation";

export const Route = createFileRoute("/_authenticated/moderation")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: moderationTab.safeParse(search["tab"]).data ?? "pending",
  }),
  beforeLoad: ({ search }) => {
    throw redirect({
      to: "/admin",
      search: { view: "approvals", status: search.tab },
      replace: true,
    });
  },
});
