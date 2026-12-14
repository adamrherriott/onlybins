import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/battles")({
  beforeLoad: ({ location }) => {
    throw redirect({ href: "/speed-dating" + location.searchStr, replace: true });
  },
});
