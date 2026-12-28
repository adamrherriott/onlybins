import { PhotoImage } from "@/components/photo-image";
import { BinProfileLink } from "@/components/bin-profile-link";
import { AccountAgreementGate } from "@/components/account-agreement";
import {
  createFileRoute,
  Link,
  useNavigate,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { MapPin, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState, PageHeading } from "@/components/onlybins";
import { guestOrder, useBrowseState } from "@/lib/use-browse-state";
import { getPublicDiscovery } from "@/lib/discovery.functions";
import { HOME_TITLE, SITE_DESCRIPTION, websiteSchema } from "@/lib/seo";
import { categoryLabel, friendlyError, pageHead } from "@/lib/bins";
import { useAuth } from "@/hooks/use-auth";
import { DiscoverVoting } from "@/components/discover-voting";
import { BRAND } from "@/lib/brand";
import { DiscoverSkeleton, PublicDiscoverSkeleton } from "@/components/page-skeletons";

export const Route = createFileRoute("/")({
  loader: async ({ location }) => {
    const seed = guestOrder(location.state.__TSR_key);
    return { seed, bins: await getPublicDiscovery({ data: { seed } }) };
  },
  head: () =>
    pageHead(HOME_TITLE, SITE_DESCRIPTION, { path: "/", fullTitle: true, jsonLd: websiteSchema }),
  pendingComponent: DiscoverPending,
  pendingMinMs: 0,
  errorComponent: DiscoverError,
  component: Discover,
});
function DiscoverPending() {
  const { user } = useAuth();
  return (
    <>
      <PageHeading title="Discover" subtitle={BRAND.discoverTagline} />
      {user ? <DiscoverSkeleton /> : <PublicDiscoverSkeleton />}
    </>
  );
}
function DiscoverError({ error }: ErrorComponentProps) {
  const router = useRouter();
  return <ErrorState message={friendlyError(error)} onRetry={() => void router.invalidate()} />;
}
function Discover() {
  const navigate = useNavigate();
  const { user, ready } = useAuth();

  useEffect(() => {
    // Sign-up confirmation emails already in circulation return to Discover.
    const { search, hash } = window.location;
    if (hash === "#battle") {
      window.location.replace("/speed-dating" + search);
      return;
    }
    const callbackParams = [new URLSearchParams(search), new URLSearchParams(hash.slice(1))];
    if (callbackParams.some((params) => params.get("error_code") === "otp_expired")) {
      void navigate({ to: "/auth", search: { verification: "expired" }, replace: true });
    }
  }, [navigate]);
  return (
    <>
      <PageHeading title="Discover" subtitle={BRAND.discoverTagline} />
      {ready && user ? (
        <AccountAgreementGate>
          <DiscoverVoting key={user.id} userId={user.id} />
        </AccountAgreementGate>
      ) : (
        <PublicDiscover />
      )}
    </>
  );
}
function PublicDiscover() {
  const { bins, seed } = Route.useLoaderData();
  useBrowseState(seed);
  return (
    <>
      <section className="mb-6 max-w-2xl break-words" aria-labelledby="about-onlybins">
        <h2 id="about-onlybins" className="text-2xl">
          Single-stream and ready to mingle.
        </h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          Think Tinder for bins. Swipe Love or Pass on funny, unusual and interesting bins or share
          your own.
        </p>
        <Link to="/about" className="mt-3 mr-4 inline-block text-sm underline underline-offset-4">
          How it works
        </Link>
        <Link
          to="/map"
          search={{}}
          className="mt-3 inline-block text-sm underline underline-offset-4"
        >
          Explore the World Bin Map
        </Link>
      </section>
      <div className="mb-6">
        <Button asChild className="h-auto min-h-9 max-w-full text-center whitespace-normal">
          <Link to="/auth">Sign in / sign up to vote</Link>
        </Button>
      </div>
      {!bins.length ? (
        <div className="empty-state">
          <h2>Single and ready to mingle.</h2>
          <p>No approved bins yet. Be the first to share one.</p>
          <Button asChild>
            <Link to="/upload">
              <Camera /> Upload a bin
            </Link>
          </Button>
        </div>
      ) : (
        <div className="bin-grid">
          {bins.map((b) => (
            <BinProfileLink
              source="public-discover"
              key={b.id}
              to="/bin/$id"
              params={{ id: b.id }}
              className="grid-bin min-w-0 [overflow-wrap:anywhere]"
            >
              {b.imageUrl && (
                <PhotoImage
                  src={b.imageUrl}
                  alt={`${b.title} – ${categoryLabel(b.category)} in ${[b.city, b.country].filter(Boolean).join(", ")}`}
                  loading="lazy"
                  decoding="async"
                />
              )}
              <div>
                <strong>{b.title}</strong>
                <p className="flex items-center gap-1">
                  <MapPin size={13} />
                  {b.city}, {b.country}
                </p>
                <p>
                  {categoryLabel(b.category)}
                  {b.username ? ` · @${b.username}` : ""}
                </p>
              </div>
            </BinProfileLink>
          ))}
        </div>
      )}
    </>
  );
}
