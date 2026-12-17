import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { linkedProfileState } from "@/lib/bin-profile-transition";

type Props = {
  to: "/bin/$id";
  params: { id: string };
  source: string;
  className?: string;
  "aria-label"?: string;
  search?: { from?: "map"; moderation?: "pending" | "approved" | "rejected" | "hidden" };
  children: ReactNode;
};

/** Keep real, shareable links and use history state only for optional motion. */
export function BinProfileLink({ source, params, ...props }: Props) {
  return (
    <Link
      {...props}
      params={params}
      data-linked-bin={params.id}
      data-linked-source={source}
      state={() =>
        linkedProfileState(
          params.id,
          typeof window === "undefined" ? "" : window.location.pathname,
          source,
        )
      }
    />
  );
}
