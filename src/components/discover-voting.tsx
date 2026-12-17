import { DateInvitation } from "./speed-dating";
import { LiquidHeart } from "./liquid-heart";
import { useState, type CSSProperties } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, MapPin, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState, Loading } from "@/components/onlybins";
import { categoryLabel, friendlyError } from "@/lib/bins";
import { keyDecision } from "@/lib/voting";
import { triggerHaptic } from "@/lib/haptics";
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
  const loveFeedback = loved ? <LiquidHeart key={mutation.submittedAt} /> : null;
  const swipe = useSwipeCard(
    async (decision) => {
      if (!bin) throw new Error("No bin available.");
      setNotice("");
      await client.cancelQueries({ queryKey });
      await mutation.mutateAsync({ binId: bin.id, decision });
    },
    () => {
      client.setQueryData<NonNullable<typeof queue.data>>(queryKey, (rows) =>
        rows?.filter((b) => b.id !== bin?.id),
      );
      void client.invalidateQueries({ queryKey });
      void client.invalidateQueries({ queryKey: ["binboard"] });
      void client.invalidateQueries({ queryKey: ["my-bin-type", userId] });
      void client.invalidateQueries({ queryKey: ["love-book", userId] });
    },
    bin?.id,
  );
  if (queue.isPending) return <Loading label="Finding your next bin…" />;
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
      className="voting-feed"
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
          {queue.data?.slice(1, 5).map((backgroundBin, index) => (
            <div
              key={backgroundBin.id}
              className="voting-stack-card"
              style={{ "--stack-depth": index + 1 } as CSSProperties}
              aria-hidden="true"
            />
          ))}
          <article
            ref={swipe.cardRef}
            key={bin.id}
            className="photo-card voting-card"
            tabIndex={0}
            aria-label={`${bin.title}, ${bin.city}, ${bin.country}. Tap to view bin.`}
            {...swipe.handlers}
            onClick={() => {
              if (!swipe.busy) void navigate({ to: "/bin/$id", params: { id: bin.id } });
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !swipe.busy) {
                event.preventDefault();
                void navigate({ to: "/bin/$id", params: { id: bin.id } });
              }
            }}
          >
            {bin.imageUrl ? (
              <img
                src={bin.imageUrl}
                alt={bin.title}
                draggable={false}
                style={bin.image_path.endsWith("-crop.webp") ? { objectFit: "contain" } : undefined}
              />
            ) : (
              <div className="photo-unavailable">Photo unavailable</div>
            )}
            <div className="photo-top">
              <span className="category-pill">{categoryLabel(bin.category)}</span>
            </div>
            <div className="photo-info">
              <h2>{bin.title}</h2>
              <p className="flex items-center gap-1">
                <MapPin size={14} /> {bin.city}, {bin.country}
              </p>
              {bin.caption && <p className="caption">{bin.caption}</p>}
              <p className="submitter">{bin.username ? `@${bin.username}` : "OnlyBins member"}</p>
            </div>
          </article>
        </div>
      </div>
      <div className="decision-bar">
        <Button
          variant="pass"
          disabled={swipe.busy}
          aria-keyshortcuts="ArrowLeft"
          onClick={() => void swipe.decide("pass")}
        >
          <X /> Pass
        </Button>
        <Button
          variant="love"
          disabled={swipe.busy}
          aria-keyshortcuts="ArrowRight"
          onClick={() => void swipe.decide("love")}
        >
          <Heart /> Love
        </Button>
      </div>
      <div className="vote-feedback" role="status" aria-live="polite">
        {loveFeedback}
        {mutation.isPending ? "Saving your vote…" : notice}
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
        >
          View bin
        </Link>
      </div>
    </section>
  );
}
