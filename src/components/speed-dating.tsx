import { BinProfileLink } from "@/components/bin-profile-link";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, HeartHandshake } from "lucide-react";
import { engagementRpc } from "@/lib/engagement";
import { triggerHaptic } from "@/lib/haptics";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "./ui/button";
import { AccountAgreementGate } from "./account-agreement";
import { LiquidHeart } from "./liquid-heart";
import { VoteActionButton } from "./vote-action-button";
import { DatingSkeleton } from "./page-skeletons";

type Side = { id: string; title: string; city: string; country: string };
type Session = {
  day: string;
  reset: string;
  used: number;
  limit: number;
  state: "ready" | "full" | "empty";
  returning: boolean;
  accepted: boolean;
  token?: string;
  sides?: Side[];
};
const PICK_CELEBRATION_MS = 240;
type Celebration = { round: Session; pick: string };

const messages = {
  start: [
    "Looking for love in all the rubbish places?",
    "Plenty more bins in the sea.",
    "Ready to get down and dirty?",
  ],
  returning: [
    "Back for more? You little waste flirt.",
    "Fresh dates. Same questionable taste.",
    "Missed us? The bins certainly missed you.",
  ],
  choice: [
    "Follow your heart. Someone’s getting dumped.",
    "Which one’s wheelie doing it for you?",
    "Go on, follow your heart.",
  ],
  saved: [
    "One loved. One dumped. Brutal.",
    "Another one bites the dustbin.",
    "Well, that’s one bin’s evening ruined.",
  ],
  halfway: ["Halfway already? You get around.", "Someone’s been a busy little bin flirt."],
  last: ["One last fling before bedtime?", "One more chance to find true rubbish love."],
  full: [
    "You’ve had your fill of rubbish dates. Come back tomorrow.",
    "Even bins need a night off. See you tomorrow.",
    "Your love life is officially overflowing. Come back tomorrow.",
  ],
  empty: [
    "You’ve officially bin around the block. New bins mean new dates.",
    "You’ve met everyone in the dating pool. We’ll need some fresh rubbish.",
  ],
};
function useDates() {
  const { user, ready } = useAuth();
  const query = useQuery({
    queryKey: ["speed-dating", user?.id],
    queryFn: () => engagementRpc<Session>("ob_date_session"),
    enabled: ready && !!user?.email_confirmed_at,
    staleTime: 0,
    retry: false,
  });
  const { refetch, data } = query;
  useEffect(() => {
    if (!data?.reset) return;
    const id = window.setTimeout(
      () => void refetch(),
      Math.max(250, Date.parse(data.reset) - Date.now() + 100),
    );
    return () => window.clearTimeout(id);
  }, [refetch, data?.reset]);
  return query;
}
export function DateInvitation() {
  const q = useDates();
  if (q.data?.state !== "ready") return null;
  const left = q.data.limit - q.data.used;
  return (
    <section className="date-invite">
      <HeartHandshake aria-hidden="true" className="text-primary" />
      <h2>Run out of love? Fancy a bit of speed dating?</h2>
      <p>
        {left} {left === 1 ? "date" : "dates"} left today.
      </p>
      <Button asChild>
        <Link to="/speed-dating">Meet your dates</Link>
      </Button>
    </section>
  );
}
function DateCard({
  side,
  result,
  children,
}: {
  side: Side;
  result?: "chosen" | "passed" | undefined;
  children?: ReactNode;
}) {
  return (
    <article className="date-card" data-date-result={result}>
      <BinProfileLink
        source="speed-dating"
        to="/bin/$id"
        params={{ id: side.id }}
        aria-label={"View " + side.title}
        className="date-photo"
      >
        <img alt={side.title} src={"/api/public/bin-photo/" + side.id} />
        {result === "chosen" && (
          <span className="date-winner-heart" aria-hidden="true">
            <LiquidHeart />
          </span>
        )}
      </BinProfileLink>
      <h2>{side.title}</h2>
      <p>{[side.city, side.country].filter(Boolean).join(", ")}</p>
      {children}
    </article>
  );
}
function PublicDates() {
  const q = useQuery({
    queryKey: ["public-date-introduction"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bins")
        .select("id,title,city,country")
        .eq("moderation_status", "approved")
        .neq("image_path", "")
        .order("created_at", { ascending: false })
        .limit(2);
      if (error) throw error;
      return data;
    },
    staleTime: 60000,
  });
  if (q.isPending) return <DatingSkeleton publicView />;
  return q.data?.length === 2 ? (
    <div className="dating-room date-pair ob-content-reveal" aria-label="Meet the bins">
      {q.data.map((s) => (
        <DateCard key={s.id} side={s} />
      ))}
    </div>
  ) : null;
}
export function SpeedDating() {
  const { user, ready } = useAuth();
  if (!ready) return <DatingSkeleton />;
  if (!user || !user.email_confirmed_at)
    return (
      <>
        <section className="date-invite">
          <HeartHandshake aria-hidden="true" className="text-primary" />
          <h2>Fancy a rubbish date?</h2>
          <p>
            {user
              ? "Verify your email and we’ll introduce you."
              : "Sign in to meet two bins and pick the one you’d take home."}
          </p>
          <Button asChild>
            <Link to={user ? "/my-onlybins" : "/auth"}>
              {user ? "Verify my email" : "Sign in / sign up"}
            </Link>
          </Button>
        </section>
        <PublicDates />
      </>
    );
  return (
    <AccountAgreementGate>
      <DatingRoom key={user.id} userId={user.id} />
    </AccountAgreementGate>
  );
}
function DatingRoom({ userId }: { userId: string }) {
  const q = useDates();
  const qc = useQueryClient();
  const [offset] = useState(() => Math.floor(Math.random() * 1000));
  const [feedback, setFeedback] = useState("");
  // Only hold the outgoing visuals; the query cache always contains the latest server session.
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const pickLocked = useRef(false);
  useEffect(() => {
    if (!celebration) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => {
      setCelebration(null);
      pickLocked.current = false;
    };
    const changed = (event: MediaQueryListEvent) => {
      if (event.matches) finish();
    };
    if (media.matches) {
      finish();
      return;
    }
    const timer = window.setTimeout(finish, PICK_CELEBRATION_MS);
    media.addEventListener?.("change", changed);
    return () => {
      window.clearTimeout(timer);
      media.removeEventListener?.("change", changed);
    };
  }, [celebration]);
  const vote = useMutation({
    mutationFn: ({ token, pick }: { token: string; pick: string; round: Session }) =>
      engagementRpc<Session>("ob_date_session", { p_token: token, p_pick: pick }),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ["speed-dating", userId] });
    },
    onSuccess: (data, { round, pick }) => {
      if (data.accepted) {
        triggerHaptic("date");
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          setCelebration({ round, pick });
        } else {
          pickLocked.current = false;
        }
      } else {
        pickLocked.current = false;
      }
      qc.setQueryData(["speed-dating", userId], data);
      setFeedback(
        data.accepted
          ? messages.saved[(offset + data.used) % messages.saved.length]!
          : "Your dates have changed. Here’s where you are now.",
      );
      void qc.invalidateQueries({ queryKey: ["date-board"] });
      if (data.accepted) {
        void qc.invalidateQueries({ queryKey: ["botw-current"] });
        void qc.invalidateQueries({ queryKey: ["binfluencers"] });
        void qc.invalidateQueries({ queryKey: ["public-bin"], refetchType: "none" });
      }
      void qc.invalidateQueries({ queryKey: ["my-badges", userId] });
      void qc.invalidateQueries({ queryKey: ["my-bin-type", userId] });
    },
    onError: () => {
      pickLocked.current = false;
    },
  });
  const d = q.data;
  if (!d)
    return q.isError ? (
      <p role="alert">
        Couldn’t find your dates.{" "}
        <button className="underline" onClick={() => void q.refetch()}>
          Try again
        </button>
      </p>
    ) : (
      <DatingSkeleton />
    );
  const left = d.limit - d.used;
  const shown = celebration?.round ?? d;
  const shownLeft = shown.limit - shown.used;
  const saving = vote.isPending && celebration === null;
  const busy = vote.isPending || celebration !== null;
  const confirmed = vote.isSuccess && vote.data.accepted;
  const entering = !celebration && confirmed && vote.data.token === d.token;
  const chosenName = confirmed
    ? vote.variables?.round.sides?.find((side) => side.id === vote.variables?.pick)?.title
    : undefined;
  const lines =
    shown.state === "empty"
      ? messages.empty
      : shown.state === "full"
        ? messages.full
        : shownLeft === 1
          ? messages.last
          : shown.used > 0 && shown.used * 2 === shown.limit
            ? messages.halfway
            : shown.used
              ? messages.choice
              : shown.returning
                ? messages.returning
                : messages.start;
  const line = lines[(offset + shown.used) % lines.length];

  function choose(pick: string) {
    if (busy || pickLocked.current || !d?.token) return;
    pickLocked.current = true;
    setFeedback("");
    vote.mutate({ token: d.token, pick, round: d });
  }
  return (
    <section className="dating-room ob-content-reveal" aria-label="Your daily dates">
      <div className="date-progress">
        <label htmlFor="dates-today">
          {d.used} of {d.limit} dates completed
        </label>
        <strong>{left} left today</strong>
        <progress id="dates-today" className="achievement-progress" value={d.used} max={d.limit} />
      </div>
      <div aria-live="polite" aria-atomic="true">
        <p className="date-line">{line}</p>
        <p className="date-feedback">
          {confirmed && !celebration && (
            <Heart className="date-saved-heart" fill="currentColor" aria-hidden="true" />
          )}
          {chosenName && <span className="sr-only">You picked {chosenName}. </span>}
          {saving ? "Saving your pick…" : feedback}
        </p>
      </div>
      {shown.state === "ready" && (
        <div className={entering ? "date-pair date-pair-entering" : "date-pair"} aria-busy={busy}>
          {shown.sides?.map((s) => (
            <DateCard
              key={s.id}
              side={s}
              result={celebration ? (s.id === celebration.pick ? "chosen" : "passed") : undefined}
            >
              <VoteActionButton
                type="button"
                aria-label={"Pick " + s.title}
                pending={saving && vote.variables?.pick === s.id}
                disabled={busy || !shown.token}
                onClick={() => choose(s.id)}
              >
                {celebration?.pick === s.id ? "Picked!" : "Pick me"}{" "}
                <Heart aria-hidden="true" size={16} fill="currentColor" />
              </VoteActionButton>
            </DateCard>
          ))}
        </div>
      )}
      {vote.isError && (
        <p role="alert">Couldn’t confirm your pick. Try again and we’ll check your date.</p>
      )}
      {shown.state !== "ready" && (
        <Button asChild variant="outline">
          <Link to="/binboard" search={{ period: "weekly", board: "dating" }}>
            See the Speed Dating Binboard
          </Link>
        </Button>
      )}
    </section>
  );
}
