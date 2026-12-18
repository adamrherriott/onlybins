import { DateInvitation } from "./speed-dating";
import { LiquidHeart } from "./liquid-heart";
import { useState, type CSSProperties, type Ref } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, MapPin, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VoteActionButton } from "@/components/vote-action-button";
import { ErrorState } from "@/components/onlybins";
import { DiscoverSkeleton } from "@/components/page-skeletons";
import { categoryLabel, friendlyError } from "@/lib/bins";
import { keyDecision, SWIPE_PREVIEW_MIN_OPACITY, type VoteDecision } from "@/lib/voting";
import { triggerHaptic } from "@/lib/haptics";
import {
  binPhotoTransitionName,
  canAnimateBinProfile,
  discoverProfileState,
} from "@/lib/bin-profile-transition";
import { useSwipeCard } from "@/hooks/use-swipe-card";
import { getVotingQueue, submitVote } from "@/lib/voting.functions";

function getDiscoverSeed(userId: string) {
  const key = `onlybins:discover-seed:${userId}`;
  const seed = crypto.randomUUID();
  try {
    const saved = sessionStorage.getItem(key);
    if (saved) return saved;
    sessionStorage.setItem(key, seed);
  } catch {
    // The query key retains the order while mounted if storage is unavailable.
  }
  return seed;
}

/** Keep the same image mounted when the preview becomes the active card. */
function DiscoverPhoto({
  bin,
  preview,
  previewRef,
}: {
  bin: { id: string; imageUrl?: string; image_path: string; title: string };
  preview: boolean;
  previewRef: Ref<HTMLImageElement>;
}) {
  const [failed, setFailed] = useState(false);
  if (!bin.imageUrl || failed) {
    return preview ? null : <div className="photo-unavailable">Photo unavailable</div>;
  }
  return (
    <img
      ref={preview ? previewRef : undefined}
      src={bin.imageUrl}
      alt={preview ? "" : bin.title}
      data-bin-transition-photo={preview ? undefined : bin.id}
      draggable={false}
      onError={() => setFailed(true)}
      style={{
        objectFit: bin.image_path.endsWith("-crop.webp") ? "contain" : undefined,
        opacity: preview ? SWIPE_PREVIEW_MIN_OPACITY : undefined,
        viewTransitionName: preview ? undefined : binPhotoTransitionName(bin.id),
      }}
    />
  );
}

export function DiscoverVoting({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const fetchQueue = useServerFn(getVotingQueue);
  const saveVote = useServerFn(submitVote);
  const client = useQueryClient();
  const [seed] = useState(() => getDiscoverSeed(userId));
  const queryKey = ["discover-voting", userId, seed];
  const queue = useQuery({
    queryKey,
    queryFn: () => fetchQueue({ data: { seed } }),
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const bin = queue.data?.[0];
  const [notice, setNotice] = useState("");
  const [pendingDecision, setPendingDecision] = useState<VoteDecision | null>(null);
  const mutation = useMutation({
    mutationFn: (vote: { binId: string; decision: "love" | "pass" }) => saveVote({ data: vote }),
    onSuccess: (result, vote) => {
      if (result.status === "saved") triggerHaptic(vote.decision);
      setNotice(
        result.status === "already-voted"
          ? "Your earlier vote is already saved."
          : vote.decision === "love"
            ? "Love saved."
            : "Pass saved.",
      );
    },
  });
  const loved =
    mutation.isSuccess &&
    mutation.data.status === "saved" &&
    mutation.variables.decision === "love";
  const loveFeedback =
    loved && !pendingDecision ? <LiquidHeart key={mutation.submittedAt} /> : null;
  const swipe = useSwipeCard(
    async (decision) => {
      if (!bin) throw new Error("No bin available.");
      // Acknowledge the input before even waiting for query cancellation.
      setPendingDecision(decision);
      setNotice("");
      try {
        await client.cancelQueries({ queryKey });
        await mutation.mutateAsync({ binId: bin.id, decision });
      } finally {
        setPendingDecision(null);
      }
    },
    () => {
      client.setQueryData<NonNullable<typeof queue.data>>(queryKey, (rows) =>
        rows?.filter((b) => b.id !== bin?.id),
      );
      void client.invalidateQueries({ queryKey });
      void client.invalidateQueries({ queryKey: ["binboard"] });
      void client.invalidateQueries({ queryKey: ["binfluencers"] });
      void client.invalidateQueries({ queryKey: ["botw-current"] });
      void client.invalidateQueries({ queryKey: ["public-bin", bin?.id] });
      void client.invalidateQueries({ queryKey: ["my-bin-type", userId] });
      void client.invalidateQueries({ queryKey: ["love-book", userId] });
    },
    bin?.id,
  );
  // Keep only the dimensions (not the image bytes) in navigation history,
  // reserving the correct profile photo space even if its request is slow.
  function profileState(id: string) {
    return discoverProfileState(id, swipe.cardRef.current?.querySelector("img"));
  }
  function openProfile(id: string) {
    if (swipe.busy) return;
    void navigate({
      to: "/bin/$id",
      params: { id },
      state: profileState(id),
      viewTransition: canAnimateBinProfile(),
    });
  }
  if (queue.isPending) return <DiscoverSkeleton />;
  if (queue.isError)
    return <ErrorState message={friendlyError(queue.error)} onRetry={() => void queue.refetch()} />;
  if (!bin)
    return (
      <>
        <div className="mb-4 space-y-2">
          <h2 className="text-xl font-bold">You’ve bin around the block!</h2>
          <p>You’re all caught up. No more approved bins to swipe on right now.</p>
          <p role="status">
            {loveFeedback}
            {notice}
          </p>
          <Button
            variant="outline"
            disabled={queue.isFetching}
            onClick={() => void queue.refetch()}
          >
            <RefreshCw className={queue.isFetching ? "animate-spin" : ""} /> Check for new bins
          </Button>
        </div>
        <DateInvitation />
      </>
    );
  return (
    <section
      className="voting-feed ob-content-reveal"
      aria-label="Discover voting"
      aria-busy={swipe.busy}
      onKeyDown={(event) => {
        if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
        const decision = keyDecision(event.key);
        if (decision) {
          event.preventDefault();
          void swipe.decide(decision);
        }
      }}
    >
      <div className="voting-stage">
        <div className="voting-stack">
          {queue.data?.slice(0, 5).map((entry, index) => {
            const front = index === 0;
            return (
              <article
                key={entry.id}
                ref={front ? swipe.cardRef : undefined}
                className={front ? "photo-card voting-card" : "voting-stack-card"}
                style={front ? undefined : ({ "--stack-depth": index } as CSSProperties)}
                tabIndex={front ? 0 : undefined}
                aria-hidden={front ? undefined : true}
                aria-label={
                  front
                    ? `${entry.title}, ${entry.city}, ${entry.country}. Tap to view bin.`
                    : undefined
                }
                {...(front ? swipe.handlers : {})}
                onClick={front ? () => openProfile(entry.id) : undefined}
                onKeyDown={
                  front
                    ? (event) => {
                        if (event.key === "Enter" && !swipe.busy) {
                          event.preventDefault();
                          openProfile(entry.id);
                        }
                      }
                    : undefined
                }
              >
                {index <= 1 && (
                  <DiscoverPhoto
                    key={entry.imageUrl}
                    bin={entry}
                    preview={!front}
                    previewRef={swipe.previewRef}
                  />
                )}
                {front && (
                  <>
                    <div className="photo-top">
                      <span className="category-pill">{categoryLabel(entry.category)}</span>
                    </div>
                    <div className="photo-info">
                      <h2>{entry.title}</h2>
                      <p className="flex items-center gap-1">
                        <MapPin size={14} /> {entry.city}, {entry.country}
                      </p>
                      {entry.caption && <p className="caption">{entry.caption}</p>}
                      <p className="submitter">
                        {entry.username ? `@${entry.username}` : "OnlyBins member"}
                      </p>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      </div>
      <div className="decision-bar">
        <VoteActionButton
          variant="pass"
          pending={pendingDecision === "pass"}
          disabled={swipe.busy}
          aria-keyshortcuts="ArrowLeft"
          onClick={() => void swipe.decide("pass")}
        >
          <X /> Pass
        </VoteActionButton>
        <VoteActionButton
          variant="love"
          pending={pendingDecision === "love"}
          disabled={swipe.busy}
          aria-keyshortcuts="ArrowRight"
          onClick={() => void swipe.decide("love")}
        >
          <Heart /> Love
        </VoteActionButton>
      </div>
      <div className="vote-feedback" role="status" aria-live="polite">
        {loveFeedback}
        {pendingDecision || mutation.isPending ? "Saving your vote…" : notice}
      </div>
      {mutation.isError && (
        <div className="vote-error" role="alert">
          <p>{friendlyError(mutation.error)}</p>
          <Button
            variant="outline"
            disabled={swipe.busy}
            onClick={() => {
              mutation.reset();
              void queue.refetch();
            }}
          >
            <RefreshCw /> Refresh Discover
          </Button>
        </div>
      )}
      <div className="text-center">
        <Link
          className="text-sm text-muted-foreground underline"
          to="/bin/$id"
          params={{ id: bin.id }}
          state={() => profileState(bin.id)}
          viewTransition={canAnimateBinProfile()}
        >
          View bin
        </Link>
      </div>
    </section>
  );
}
