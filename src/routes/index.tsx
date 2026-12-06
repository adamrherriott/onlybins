import { AccountAgreementGate } from "@/components/account-agreement";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState, Loading, PageHeading } from "@/components/onlybins";
import { listApproved } from "@/lib/bins-api";
import { categoryLabel, friendlyError, pageHead } from "@/lib/bins";
import { useAuth } from "@/hooks/use-auth";
import { DiscoverVoting } from "@/components/discover-voting";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Discover",
      "Love or pass on the world’s hottest bins. Discover approved bins shared by the OnlyBins community.",
    ),
  component: Discover,
});
function Discover() {
  const navigate = useNavigate();
  const { user, ready } = useAuth();

  useEffect(() => {
    // Sign-up confirmation emails already in circulation return to Discover.
    const { search, hash } = window.location;
    const callbackParams = [new URLSearchParams(search), new URLSearchParams(hash.slice(1))];
    if (callbackParams.some((params) => params.get("error_code") === "otp_expired")) {
      void navigate({ to: "/auth", search: { verification: "expired" }, replace: true });
    }
  }, [navigate]);
  return (
    <>
      <PageHeading
        title="Discover"
        subtitle="A little rubbish. A lot to love."
      />
      {!ready ? (
        <Loading label="Checking sign-in…" />
      ) : user ? (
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
  const q = useQuery({ queryKey: ["approved"], queryFn: () => listApproved() });
  return (
    <>
      <div className="mb-6">
        <Button asChild>
          <Link to="/auth">Sign in / sign up to vote</Link>
        </Button>
      </div>
      {q.isPending ? (
        <Loading label="Finding bins…" />
      ) : q.isError ? (
        <ErrorState
          message={friendlyError(q.error)}
          onRetry={() => void q.refetch()}
        />
      ) : !q.data.length ? (
        <div className="empty-state">
          <h2>No bins yet.</h2>
          <p>Be the first to share one.</p>
          <Button asChild>
            <Link to="/upload">
              <Camera /> Upload a bin
            </Link>
          </Button>
        </div>
      ) : (
        <div className="bin-grid">
          {q.data.map((b) => (
            <Link
              key={b.id}
              to="/bin/$id"
              params={{ id: b.id }}
              className="grid-bin"
            >
              {b.imageUrl && (
                <img src={b.imageUrl} alt={b.title} loading="lazy" />
              )}
              <div>
                <strong>{b.title}</strong>
                <p className="flex items-center gap-1">
                  <MapPin size={13} />
                  {b.city}, {b.country}
                </p>
                <p>
                  {categoryLabel(b.category)} · @{b.username}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
