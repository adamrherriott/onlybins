import { BinProfileLink } from "@/components/bin-profile-link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, HeartHandshake, Ghost, Timer, RotateCcw } from "lucide-react";
import { engagementRpc } from "@/lib/engagement";
import { triggerHaptic } from "@/lib/haptics";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { AccountAgreementGate } from "./account-agreement";
import { LiquidHeart } from "./liquid-heart";
import { VoteActionButton } from "./vote-action-button";
import { DatingSkeleton } from "./page-skeletons";
import {
  datePhrase,
  DATE_DURATION_MS,
  QUICK_DATE_MS,
  DATE_WARNING_SECONDS,
} from "@/lib/date-phrases";
import { useDateClock } from "@/hooks/use-date-clock";

type Side = { id: string; title: string; city: string; country: string };
type Session = {
  day: string;
  reset: string;
  used: number;
  limit: number;
  state: "ready" | "full" | "empty";
  returning: boolean;
  accepted: boolean;
  chances?: number;
  expired?: boolean;
  outcome?: "picked" | "expired" | "retried" | "missed";
  token?: string;
  sides?: Side[];
};
const PICK_CELEBRATION_MS = 240;
type Celebration = { round: Session; pick?: string | undefined };
type Action = "pick" | "untimed_pick" | "expire" | "retry" | "miss";
type DateAction = {
  token: string;
  action: Action;
  pick?: string | undefined;
  elapsed?: number | undefined;
  round: Session;
};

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
    refetchOnWindowFocus: false,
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
  onImageReady,
}: {
  side: Side;
  result?: "chosen" | "passed" | "ghosted" | undefined;
  onImageReady?: (id: string) => void;
  children?: ReactNode;
}) {
  const [broken, setBroken] = useState(false);
  // Bind at mount so a fast load cannot land between paint and an effect.
  const watchPhoto = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image) return;
      let active = true;
      const failed = () => {
        if (active) setBroken(true);
        active = false;
      };
      const check = async () => {
        if (!image.naturalWidth || !image.naturalHeight) return failed();
        try {
          if (typeof image.decode === "function") await image.decode();
          if (active) onImageReady?.(side.id);
        } catch {
          failed();
        }
      };
      if (image.complete) void check();
      else {
        image.addEventListener("load", check, { once: true });
        image.addEventListener("error", failed, { once: true });
      }
      return () => {
        active = false;
        image.removeEventListener("load", check);
        image.removeEventListener("error", failed);
      };
    },
    [onImageReady, side.id],
  );
  return (
    <article className="date-card" data-date-result={result}>
      {broken ? (
        <button type="button" className="date-photo min-h-11" onClick={() => setBroken(false)}>
          Retry photo
        </button>
      ) : (
        <BinProfileLink
          source="speed-dating"
          to="/bin/$id"
          params={{ id: side.id }}
          aria-label={"View " + side.title}
          className="date-photo"
        >
          <img alt={side.title} src={"/api/public/bin-photo/" + side.id} ref={watchPhoto} />
          {result === "chosen" && (
            <span className="date-winner-heart" aria-hidden="true">
              <LiquidHeart />
            </span>
          )}
        </BinProfileLink>
      )}
      <h2 title={side.title}>{side.title}</h2>
      <p title={[side.city, side.country].filter(Boolean).join(", ")}>
        {[side.city, side.country].filter(Boolean).join(", ")}
      </p>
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
  const [started, setStarted] = useState(false);
  const [timed, setTimed] = useState(true);
  const [feedback, setFeedback] = useState("");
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
      if (event.matches && celebration.pick) finish();
    };
    if (media.matches && celebration.pick) {
      finish();
      return;
    }
    // Leave enough time to read a missed-date message, even with reduced motion.
    const timer = window.setTimeout(finish, celebration.pick ? PICK_CELEBRATION_MS : 1250);
    media.addEventListener?.("change", changed);
    return () => {
      window.clearTimeout(timer);
      media.removeEventListener?.("change", changed);
    };
  }, [celebration]);
  const vote = useMutation({
    mutationFn: ({ token, pick, action, elapsed }: DateAction) =>
      engagementRpc<Session>("ob_date_game", {
        p_token: token,
        p_pick: pick ?? null,
        p_action: action,
        p_elapsed_ms: elapsed ?? null,
      }),
    onMutate: async () => {
      await qc.cancelQueries({ queryKey: ["speed-dating", userId] });
    },
    onSuccess: (data, { round, pick, elapsed, action }) => {
      if (data.accepted && data.outcome === "picked") {
        triggerHaptic("date");
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          setCelebration({ round, pick });
        } else {
          pickLocked.current = false;
        }
        setFeedback(
          datePhrase(
            action === "pick" && elapsed !== undefined && elapsed <= QUICK_DATE_MS
              ? "quick"
              : "saved",
            offset,
            data.used,
          ),
        );
        void qc.invalidateQueries({ queryKey: ["date-board"] });
        void qc.invalidateQueries({ queryKey: ["botw-current"] });
        void qc.invalidateQueries({ queryKey: ["binfluencers"] });
        void qc.invalidateQueries({ queryKey: ["public-bin"], refetchType: "none" });
        void qc.invalidateQueries({ queryKey: ["my-bin-type", userId] });
      } else if (data.accepted && data.outcome === "missed") {
        setCelebration({ round });
        setFeedback(datePhrase("missed", offset, data.used) + " No vote cast.");
      } else {
        pickLocked.current = false;
        setFeedback(
          data.accepted && data.outcome === "retried"
            ? datePhrase("retried", offset, data.used + 3 - (data.chances ?? 3))
            : data.accepted && data.outcome === "expired"
              ? datePhrase("expired", offset, data.used + 3 - (data.chances ?? 3))
              : "Your dates have changed. Here’s where you are now.",
        );
      }
      qc.setQueryData(["speed-dating", userId], data);
      if (data.outcome === "picked" || data.outcome === "missed")
        void qc.invalidateQueries({ queryKey: ["my-badges", userId] });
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
  const chances = d.chances ?? 3;
  const shown = celebration?.round ?? d;
  const saving = vote.isPending && celebration === null;
  const busy = vote.isPending || celebration !== null;
  const confirmed = vote.isSuccess && vote.data.accepted && vote.data.outcome === "picked";
  const entering =
    !celebration && vote.isSuccess && vote.data.accepted && vote.data.token === d.token;
  const chosenName = confirmed
    ? vote.variables?.round.sides?.find((side) => side.id === vote.variables?.pick)?.title
    : undefined;
  const lines =
    shown.state === "empty"
      ? messages.empty
      : shown.state === "full"
        ? messages.full
        : shown.returning
          ? messages.returning
          : messages.start;
  const line = lines[(offset + shown.used) % lines.length];

  function actOnDate(action: Action, pick?: string | undefined, elapsed?: number | undefined) {
    if (busy || pickLocked.current || !d?.token) return;
    pickLocked.current = true;
    setFeedback("");
    if (action === "expire") triggerHaptic("date-expired");
    vote.mutate({ token: d.token, action, pick, elapsed, round: d });
  }
  return (
    <section
      className="dating-room ob-content-reveal"
      data-date-playing={started && shown.state === "ready"}
      aria-label="Your daily dates"
    >
      <div className="date-progress">
        <label htmlFor="dates-today">
          {d.used} of {d.limit} dates completed
        </label>
        <strong>{left} left today</strong>
        <progress id="dates-today" className="achievement-progress" value={d.used} max={d.limit} />
      </div>
      {shown.state === "ready" && (
        <div className="date-chances" aria-label={chances + " second chances left today"}>
          <span aria-hidden="true" className="date-chance-hearts">
            {[0, 1, 2].map((i) => (
              <Heart key={i} size={18} fill={i < chances ? "currentColor" : "none"} />
            ))}
          </span>
          <span>
            {chances} second {chances === 1 ? "chance" : "chances"} left today
          </span>
        </div>
      )}
      {shown.state === "ready" && !started ? (
        <div className="date-invite date-start">
          <HeartHandshake className="text-primary" size={36} aria-hidden="true" />
          <h2>{line}</h2>
          <p>
            Five seconds. Two bins. One heart. Pick the one you’d take home before time runs out.
          </p>
          <p>
            Three second chances a day. Missed dates use one of your {d.limit} slots, but neither
            bin gets a vote.
          </p>
          <label className="date-untimed">
            <span>Play without a timer</span>
            <Switch checked={!timed} onCheckedChange={(checked) => setTimed(!checked)} />
          </label>
          <Button onClick={() => setStarted(true)}>
            <Heart fill="currentColor" aria-hidden="true" /> Start speed dating
          </Button>
        </div>
      ) : (
        <>
          <div className="date-feedback-region" aria-live="polite" aria-atomic="true">
            <p className="date-feedback">
              {confirmed && !celebration && (
                <Heart className="date-saved-heart" fill="currentColor" aria-hidden="true" />
              )}
              {chosenName && <span className="sr-only">You picked {chosenName}. </span>}
              {saving
                ? vote.variables?.pick
                  ? "Saving your pick…"
                  : "Checking your date…"
                : feedback}
            </p>
          </div>
          {shown.state === "ready" && shown.token && (
            <ActiveDate
              key={shown.token}
              userId={userId}
              round={shown}
              timed={timed}
              busy={busy}
              savingPick={saving ? vote.variables?.pick : undefined}
              failed={vote.isError}
              celebration={celebration}
              entering={entering}
              offset={offset}
              onAction={actOnDate}
            />
          )}
          {vote.isError && (
            <div role="alert" className="date-error">
              Couldn’t confirm your date. Try again and we’ll check where you are.
              <Button
                variant="outline"
                onClick={() => {
                  if (!vote.variables || pickLocked.current || busy) return;
                  pickLocked.current = true;
                  vote.mutate(vote.variables);
                }}
              >
                Try again
              </Button>
            </div>
          )}
          {shown.state !== "ready" && (
            <>
              <p className="date-line">{line}</p>
              <Button asChild variant="outline">
                <Link to="/binboard" search={{ period: "weekly", board: "dating" }}>
                  See the Speed Dating Binboard
                </Link>
              </Button>
            </>
          )}
        </>
      )}
    </section>
  );
}

function ActiveDate({
  userId,
  round,
  timed,
  busy,
  savingPick,
  failed,
  celebration,
  entering,
  offset,
  onAction,
}: {
  userId: string;
  round: Session;
  timed: boolean;
  busy: boolean;
  savingPick?: string | undefined;
  failed: boolean;
  celebration: Celebration | null;
  entering: boolean;
  offset: number;
  onAction: (action: Action, pick?: string | undefined, elapsed?: number | undefined) => void;
}) {
  const [loaded, setLoaded] = useState<string[]>([]);
  const ready = !!round.sides?.length && round.sides.every((s) => loaded.includes(s.id));
  const { seconds, pairRef, elapsed } = useDateClock(
    userId,
    round.token!,
    timed && ready && !busy && !failed && !round.expired,
    () => onAction("expire"),
    () => triggerHaptic("date-warning"),
  );
  const rememberImage = useCallback(
    (id: string) => setLoaded((old) => (old.includes(id) ? old : [...old, id])),
    [],
  );
  const stage = seconds <= DATE_WARNING_SECONDS ? "late" : seconds <= 3 ? "middle" : "early";
  const sequence = round.used + 3 - (round.chances ?? 3);
  const ghosted = !!celebration && !celebration.pick;
  const canPick = ready && !busy && !failed && !round.expired && (!timed || seconds > 0);
  function choose(id: string) {
    if (!canPick) return;
    if (timed && elapsed.current >= DATE_DURATION_MS) {
      onAction("expire");
      return;
    }
    onAction(timed ? "pick" : "untimed_pick", id, timed ? Math.floor(elapsed.current) : undefined);
  }
  return (
    <>
      <div className="date-timer-heading">
        <p className="date-line" aria-live="polite">
          {round.expired
            ? "Time’s up!"
            : !ready
              ? "Getting your dates ready…"
              : datePhrase(timed ? stage : "early", offset, sequence)}
        </p>
        {timed && !round.expired && !ghosted && (
          <span
            className="date-seconds"
            data-urgent={seconds <= DATE_WARNING_SECONDS && ready}
            aria-label={seconds + " seconds remaining"}
          >
            <Heart size={19} fill="currentColor" aria-hidden="true" /> {seconds}s
          </span>
        )}
      </div>
      <div
        ref={pairRef}
        className={entering ? "date-pair date-pair-entering" : "date-pair"}
        data-timed={timed}
        data-expired={!!round.expired || ghosted}
        aria-busy={busy}
      >
        {round.sides?.map((s) => (
          <DateCard
            key={s.id}
            side={s}
            onImageReady={rememberImage}
            result={
              ghosted
                ? "ghosted"
                : celebration
                  ? s.id === celebration.pick
                    ? "chosen"
                    : "passed"
                  : undefined
            }
          >
            <VoteActionButton
              type="button"
              aria-label={"Pick " + s.title}
              pending={savingPick === s.id}
              disabled={!canPick}
              onClick={() => choose(s.id)}
            >
              {celebration?.pick === s.id ? "Picked!" : "Pick me"}{" "}
              <Heart aria-hidden="true" size={16} fill="currentColor" />
            </VoteActionButton>
          </DateCard>
        ))}
      </div>
      {ghosted && (
        <div className="date-ghost-message" role="status">
          <Ghost aria-hidden="true" /> Date missed
        </div>
      )}
      {round.expired && !ghosted && (
        <div className="date-retry">
          <h2>
            <Timer aria-hidden="true" size={20} /> Give love a second chance?
          </h2>
          <p>Retry these two bins, or miss the date and use one daily slot.</p>
          <div className="date-retry-actions">
            <Button disabled={busy || failed || !round.chances} onClick={() => onAction("retry")}>
              <RotateCcw aria-hidden="true" /> Second chance ({round.chances} left)
            </Button>
            <Button variant="outline" disabled={busy || failed} onClick={() => onAction("miss")}>
              Miss this date
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
