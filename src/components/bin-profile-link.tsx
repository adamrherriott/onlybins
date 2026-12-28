import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useRouteChunkWarmup } from "@/hooks/use-route-chunk-warmup";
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
  const publicSource = [
    "public-discover",
    "collection-gallery",
    "discover-board",
    "date-board",
    "botw-current",
    "botw-history",
    "map",
  ].includes(source);
  return publicSource ? (
    <WarmProfileLink source={source} params={params} {...props} />
  ) : (
    <ProfileLink source={source} params={params} {...props} />
  );
}

function WarmProfileLink(props: Props) {
  const warm = useRouteChunkWarmup();
  return <ProfileLink {...props} intent={warm("/bin/$id")} />;
}

function ProfileLink({
  source,
  params,
  intent,
  ...props
}: Props & { intent?: ReturnType<ReturnType<typeof useRouteChunkWarmup>> }) {
  return (
    <Link
      {...intent}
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
