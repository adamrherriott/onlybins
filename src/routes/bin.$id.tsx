import { buildCollections, collectionPath } from "@/lib/bin-collections";
import { BinProfileScores } from "@/components/bin-profile-scores";
import BinProfileMap from "@/components/bin-profile-map";
import { BinHonours } from "@/components/battles";
import { AccountAgreementGate } from "@/components/account-agreement";
import {
  createFileRoute,
  Link,
  useNavigate,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import {
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
  queryOptions,
} from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Heart, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HoldToConfirm } from "@/components/hold-to-confirm";
import { VoteActionButton } from "@/components/vote-action-button";
import { BinProfileSkeleton } from "@/components/page-skeletons";
import { ErrorState, StatusPill } from "@/components/onlybins";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useIsMobile } from "@/hooks/use-mobile";
import { getBin } from "@/lib/bins-api";
import { categoryLabel, friendlyError, pageHead } from "@/lib/bins";
import { getPublicBin } from "@/lib/public-bin.functions";
import { publicBinUrl, publicBinPhotoUrl, isShareableBin } from "@/lib/bin-sharing";
import { BinSharing } from "@/components/bin-sharing";
import { LiquidHeart } from "@/components/liquid-heart";
import { submitVote } from "@/lib/voting.functions";
import { triggerHaptic } from "@/lib/haptics";
import { removeVotedBinFromDiscoverCache } from "@/lib/discover-cache";
import {
  binPhotoTransitionName,
  canAnimateBinProfile,
  discoverOriginForRenderedBin,
  matchingDiscoverProfile,
  linkedOriginForRenderedBin,
} from "@/lib/bin-profile-transition";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { SITE_URL } from "@/lib/seo";
import type { z } from "zod";
import { moderationBinTab, useModerationAction, useModerationJobs } from "@/hooks/use-moderation";

type BinSearch = { moderation?: z.infer<typeof moderationBinTab> | undefined; from?: "map" };

const publicBinQuery = (id: string) =>
  queryOptions({
    queryKey: ["public-bin", id],
    queryFn: () => getPublicBin({ data: { id } }),
    staleTime: 0,
  });
export const Route = createFileRoute("/bin/$id")({
  validateSearch: (search: Record<string, unknown>): BinSearch => ({
    moderation: moderationBinTab.safeParse(search["moderation"]).data,
    ...(search["from"] === "map" ? { from: "map" } : {}),
  }),
  loader: ({ params, context }) => context.queryClient.fetchQuery(publicBinQuery(params.id)),
  headers: ({ loaderData }) => (loaderData ? {} : { "X-OnlyBins-Unavailable": "1" }),
  head: ({ loaderData: bin, params }) => {
    if (!isShareableBin(bin) || !bin)
      return pageHead(
        "Bin unavailable",
        "This bin is not currently publicly available on OnlyBins.",
        { noindex: true },
      );
    const location = [bin.city, bin.country].filter(Boolean).join(", ");
    const description =
      `${bin.title} – ${categoryLabel(bin.category)}${location ? ` in ${location}` : ""}. ${bin.caption || "Discover this bin photo and vote Love or Pass on OnlyBins."}`
        .replace(/\s+/g, " ")
        .slice(0, 160);
    const imageAlt = `${bin.title} – ${categoryLabel(bin.category)}${location ? ` in ${location}` : ""}`;
    return pageHead(
      `${bin.title} – ${categoryLabel(bin.category)}${location ? ` in ${location}` : ""}`,
      description,
      {
        path: `/bin/${encodeURIComponent(bin.id)}`,
        image: {
          url: publicBinPhotoUrl(bin.id),
          alt: imageAlt,
          ...(bin.image_width && bin.image_height
            ? { width: bin.image_width, height: bin.image_height }
            : {}),
        },
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "WebPage",
          "@id": `${publicBinUrl(bin.id)}#page`,
          url: publicBinUrl(bin.id),
          name: bin.title,
          description,
          inLanguage: "en-GB",
          isPartOf: { "@id": `${SITE_URL}/#website` },
          primaryImageOfPage: { "@id": `${publicBinUrl(bin.id)}#photo` },
          mainEntity: {
            "@type": "ImageObject",
            name: bin.title,
            "@id": `${publicBinUrl(bin.id)}#photo`,
            representativeOfPage: true,
            ...(bin.image_width && bin.image_height
              ? { width: bin.image_width, height: bin.image_height }
              : {}),
            contentUrl: publicBinPhotoUrl(bin.id),
            caption: bin.caption || imageAlt,
            ...(location ? { contentLocation: { "@type": "Place", name: location } } : {}),
          },
        },
      },
    );
  },
  pendingComponent: BinProfilePending,
  pendingMinMs: 0,
  component: BinDetail,
});
function BinProfilePending() {
  const { id } = Route.useParams();
  const entry = useRouterState({
    select: (state) =>
      matchingDiscoverProfile(state.location.state.onlybinsDiscoverProfile, id) ??
      linkedOriginForRenderedBin(id, state.location),
  });
  return <BinProfileSkeleton width={entry?.width} height={entry?.height} />;
}
function BinDetail() {
  const { id } = Route.useParams();
  const discoverOrigin = useRouterState({
    select: (state) => discoverOriginForRenderedBin(id, state.location, state.resolvedLocation),
  });
  const discoverEntry = matchingDiscoverProfile(discoverOrigin, id);
  const linkedEntry = useRouterState({
    select: (state) => linkedOriginForRenderedBin(id, state.location, state.resolvedLocation),
  });
  const router = useRouter();
  const linkedBack = linkedEntry && router.history.canGoBack();
  const backLabel =
    linkedEntry?.origin === "/map"
      ? "Back to map"
      : linkedEntry?.origin === "/binboard"
        ? "Back to Binboard"
        : linkedEntry?.origin === "/my-onlybins"
          ? "Back to My OnlyBins"
          : linkedEntry?.origin === "/speed-dating"
            ? "Back to Speed Dating"
            : linkedEntry?.origin === "/admin"
              ? "Back to Admin"
              : linkedEntry?.origin === "/"
                ? "Back to Discover"
                : linkedEntry?.origin.startsWith("/collections/")
                  ? "Back to collection"
                  : "Back to bins";
  const { user, ready, isAdmin } = useAuth();
  const isMobile = useIsMobile();
  const { moderation, from } = Route.useSearch();
  const moderationTab = user && isAdmin ? moderation : undefined;
  const publicQuery = useSuspenseQuery(publicBinQuery(id));
  // Preserve the existing owner/admin view of hidden submissions without exposing them to public loaders or metadata.
  const q = useQuery({
    queryKey: ["bin", id, user?.id],
    queryFn: () => getBin(id),
    enabled: !!user && !publicQuery.data,
  });
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");
  async function report(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const { error } = await supabase
      .from("reports")
      .insert({ bin_id: id, reporter_id: user.id, reason: reason.trim() });
    setMsg(error ? friendlyError(error) : "Thanks — a moderator will take a look.");
    if (!error) setReason("");
  }
  if (!publicQuery.data && (!ready || (user && q.isPending)))
    return (
      <BinProfileSkeleton
        width={discoverEntry?.width ?? linkedEntry?.width}
        height={discoverEntry?.height ?? linkedEntry?.height}
      />
    );
  if (!publicQuery.data && user && q.isError)
    return <ErrorState message={friendlyError(q.error)} onRetry={() => void q.refetch()} />;
  const publicBin = publicQuery.data;
  const related = publicBin ? buildCollections([publicBin]) : [];
  function relatedLabel(kind: "cities" | "countries" | "types", text: string) {
    const c = related.find((group) => group.kind === kind);
    return c ? (
      <Link
        to="/collections/$kind/$slug"
        params={{ kind, slug: c.slug }}
        className="underline underline-offset-2 py-1"
      >
        {text}
      </Link>
    ) : (
      text
    );
  }
  const bin = publicBin
    ? {
        ...publicBin,
        imageUrl: `/api/public/bin-photo/${encodeURIComponent(publicBin.id)}`,
      }
    : user
      ? q.data
      : null;
  if (!bin)
    return (
      <div className="empty-state">
        <h2>This bin has moved on.</h2>
        <Button asChild>
          {moderationTab ? (
            <Link to="/moderation" search={{ tab: moderationTab }}>
              Back to moderation
            </Link>
          ) : from === "map" ? (
            <Link to="/map">Back to map</Link>
          ) : (
            <Link to="/">Back to Discover</Link>
          )}
        </Button>
      </div>
    );
  return (
    <div className="form-layout" data-linked-profile-stage={linkedEntry ? id : undefined}>
      {linkedBack ? (
        <Button variant="ghost" className="mb-5" onClick={() => router.history.back()}>
          <ArrowLeft /> {backLabel}
        </Button>
      ) : (
        <Button variant="ghost" asChild className="mb-5">
          {moderationTab ? (
            <Link to="/moderation" search={{ tab: moderationTab }}>
              <ArrowLeft /> Back to moderation
            </Link>
          ) : from === "map" ? (
            <Link to="/map" search={{ bin: id }}>
              <ArrowLeft /> Back to map
            </Link>
          ) : (
            <Link to="/" viewTransition={!!discoverEntry && !!publicBin && canAnimateBinProfile()}>
              <ArrowLeft /> Back to Discover
            </Link>
          )}
        </Button>
      )}
      <div className="grid md:grid-cols-2 gap-8 items-start">
        <div className="min-w-0">
          {bin.imageUrl && (
            <div className="relative" data-linked-photo-host={linkedEntry ? "" : undefined}>
              <img
                src={bin.imageUrl}
                alt={`${bin.title} – ${categoryLabel(bin.category)}${[bin.city, bin.country].filter(Boolean).length ? ` in ${[bin.city, bin.country].filter(Boolean).join(", ")}` : ""}`}
                className="w-full rounded-2xl"
                data-bin-transition-photo={publicBin && discoverEntry ? id : undefined}
                data-linked-profile-photo={linkedEntry ? id : undefined}
                width={publicBin?.image_width ?? discoverEntry?.width ?? linkedEntry?.width}
                height={publicBin?.image_height ?? discoverEntry?.height ?? linkedEntry?.height}
                style={{
                  viewTransitionName:
                    publicBin && discoverEntry ? binPhotoTransitionName(id) : undefined,
                }}
              />
            </div>
          )}
          <div className="hidden md:block">
            {publicBin && !isMobile && <BinProfileMap id={id} />}
          </div>
        </div>
        <div
          className="min-w-0"
          data-bin-transition-details={publicBin && discoverEntry ? id : undefined}
          data-linked-profile-details={linkedEntry ? id : undefined}
        >
          <StatusPill status={bin.moderation_status} />
          <h1 className="text-4xl mt-5 break-words">{bin.title}</h1>
          {publicBin && <BinHonours id={id} />}
          {publicBin && (
            <BinProfileScores
              key={id}
              id={id}
              scores={publicBin.scores ?? null}
              revision={publicQuery.dataUpdatedAt}
              settled={publicQuery.isSuccess && !publicQuery.isFetching}
            />
          )}
          <p className="flex gap-1 items-center text-sm text-muted-foreground mt-3">
            <MapPin size={15} />
            <span>
              {relatedLabel("cities", bin.city)}
              {bin.city && bin.country ? ", " : ""}
              {relatedLabel("countries", bin.country)}
            </span>
          </p>
          <p className="text-sm mt-5">{relatedLabel("types", categoryLabel(bin.category))}</p>
          <p className="mt-5 leading-relaxed break-words">{bin.caption}</p>
          {bin.username && (
            <p className="text-sm text-muted-foreground mt-5">Submitted by @{bin.username}</p>
          )}

          <div className="md:hidden">{publicBin && isMobile && <BinProfileMap id={id} />}</div>
          {user && isAdmin && bin.moderation_status === "pending" && (
            <ProfileModeration key={bin.id} binId={bin.id} tab={moderationTab ?? "pending"} />
          )}
          {bin.moderation_status === "approved" && user && (
            <AccountAgreementGate>
              <BinVote key={`${bin.id}:${user.id}`} binId={bin.id} userId={user.id} />
            </AccountAgreementGate>
          )}
          {publicBin && isShareableBin(publicBin) && (
            <BinSharing key={publicBin.id} bin={publicBin} />
          )}
          {user && bin.moderation_status === "approved" && (
            <form onSubmit={report} className="mt-6">
              <label className="field full">
                Report this bin
                <input
                  required
                  minLength={3}
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="What’s wrong?"
                />
              </label>
              <Button type="submit" variant="outline" className="mt-2">
                Send report
              </Button>
              <p role="status" className="text-sm mt-2">
                {msg}
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function ProfileModeration({
  binId,
  tab,
}: {
  binId: string;
  tab: NonNullable<BinSearch["moderation"]>;
}) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const jobs = useModerationJobs(true);
  const action = useModerationAction((message) => {
    toast(message);
    void navigate({ to: "/moderation", search: { tab }, replace: true });
  }, setError);
  const queued = jobs.data?.some((job) => job.bin_id === binId);
  const disabled = !jobs.isSuccess || queued || action.isPending;

  return (
    <section className="mt-6" aria-label="Moderation decision">
      <div className="flex flex-wrap gap-3">
        <Button disabled={disabled} onClick={() => action.submit({ binId, action: "approve" })}>
          Approve
        </Button>
        <HoldToConfirm
          variant="outline"
          disabled={disabled}
          label="Hold to reject"
          confirmation="Reject and permanently delete this photo and upload record?"
          onConfirm={() => action.submit({ binId, action: "reject" })}
        />
      </div>
      {action.isPending && (
        <p role="status" className="mt-2 text-sm">
          Saving decision…
        </p>
      )}
      {queued && (
        <Link
          to="/moderation"
          search={{ tab: "deletions" }}
          className="mt-2 inline-block text-sm underline"
        >
          View pending deletion
        </Link>
      )}
      {jobs.isError && (
        <div className="mt-2">
          <p role="alert" className="text-sm">
            {friendlyError(jobs.error)}
          </p>
          <Button size="sm" variant="outline" onClick={() => void jobs.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm">
          {error}
        </p>
      )}
    </section>
  );
}

function BinVote({ binId, userId }: { binId: string; userId: string }) {
  const client = useQueryClient();
  const saveVote = useServerFn(submitVote);
  const queryKey = ["my-vote", binId, userId];
  const vote = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("votes")
        .select("decision")
        .eq("bin_id", binId)
        .eq("voter_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data?.decision ?? null;
    },
    staleTime: 0,
  });
  const mutation = useMutation({
    mutationFn: (decision: "love" | "pass") => saveVote({ data: { binId, decision } }),
    onSuccess: async (result, decision) => {
      if (result.status === "saved") {
        client.setQueryData(queryKey, decision);
        triggerHaptic(decision);
      } else void client.invalidateQueries({ queryKey });
      // Returning to Discover must not briefly re-show a bin already voted on.
      await removeVotedBinFromDiscoverCache(client, userId, binId);
      void client.invalidateQueries({ queryKey: ["binboard"] });
      void client.invalidateQueries({ queryKey: ["botw-current"] });
      void client.invalidateQueries({ queryKey: ["public-bin", binId] });
      void client.invalidateQueries({ queryKey: ["binfluencers"] });
      void client.invalidateQueries({ queryKey: ["my-bin-type", userId] });
      void client.invalidateQueries({ queryKey: ["love-book", userId] });
    },
  });

  return (
    <section className="mt-6" aria-label="Your vote">
      {vote.isPending ? (
        <p className="text-sm text-muted-foreground" role="status">
          Checking your vote…
        </p>
      ) : vote.isError ? (
        <div role="alert">
          <p className="text-sm">Couldn’t check your vote: {friendlyError(vote.error)}</p>
          <Button variant="outline" onClick={() => void vote.refetch()} className="mt-2">
            Try again
          </Button>
        </div>
      ) : vote.data ? (
        <p className="text-sm text-muted-foreground" role="status">
          {mutation.isSuccess &&
            mutation.data.status === "saved" &&
            mutation.variables === "love" && <LiquidHeart key={mutation.submittedAt} />}
          You’ve already voted on this bin — you{" "}
          {vote.data === "love" ? "loved it" : "passed on it"}.
        </p>
      ) : (
        <>
          <p className="text-sm font-medium mb-3">What do you think of this bin?</p>
          <div className="profile-vote-actions flex flex-wrap gap-3">
            <VoteActionButton
              variant="pass"
              pending={mutation.isPending && mutation.variables === "pass"}
              disabled={mutation.isPending}
              onClick={() => mutation.mutate("pass")}
            >
              <X /> Pass
            </VoteActionButton>
            <VoteActionButton
              variant="love"
              pending={mutation.isPending && mutation.variables === "love"}
              disabled={mutation.isPending}
              onClick={() => mutation.mutate("love")}
            >
              <Heart /> Love
            </VoteActionButton>
          </div>
        </>
      )}
      {mutation.isPending && (
        <p role="status" className="text-sm mt-2">
          Saving your vote…
        </p>
      )}
      {mutation.isError && (
        <p role="alert" className="text-sm mt-2">
          {friendlyError(mutation.error)}
        </p>
      )}
    </section>
  );
}
