import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  HeartHandshake,
  HeartCrack,
  Stamp,
  Trophy,
  Crown,
  Flame,
  Flower2,
  Globe,
  Hand,
  Heart,
  Layers,
  LockKeyhole,
  MoveRight,
  Swords,
  CalendarHeart,
  Tickets,
  Route,
  Glasses,
  CalendarCheck,
  BadgeCheck,
  Sparkles,
  Magnet,
  Gem,
  Zap,
  Ghost,
  Timer,
  HeartPulse,
} from "lucide-react";
import { badgeRarityLabel } from "@/lib/achievement-rarity";
import { newestBadgesFirst } from "@/lib/achievement-order";
import { engagementRpc } from "@/lib/engagement";
import { triggerAchievementHaptic } from "@/lib/haptics";
import { useAuth } from "@/hooks/use-auth";
import { AchievementSharing } from "./achievement-sharing";
import { AchievementsSkeleton } from "./page-skeletons";
import { toast } from "sonner";

export interface Badge {
  slug: string;
  name: string;
  description: string;
  symbol: string;
  goal: number;
  progress: number;
  earned: string | null;
  new: boolean;
  historical: boolean;
  repeat?: number;
}
const marks = {
  "date-first": CalendarHeart,
  "date-serial": Tickets,
  "date-block": Route,
  "date-twenty": Glasses,
  "date-streak": CalendarCheck,
  "date-flirt": BadgeCheck,
  "date-rubbish": Sparkles,
  "date-magnet": Magnet,
  "date-eligible": Gem,
  "date-first-sight": Zap,
  "date-ghost": Ghost,
  "date-last-minute": Timer,
  "date-no-ghosts": HeartPulse,
  "date-speed-demon": Flame,
  "fussy-flirt": HeartCrack,
  passport: Stamp,
  heart: Heart,
  catch: HeartHandshake,
  trophy: Trophy,
  crown: Crown,
  camera: Camera,
  flame: Flame,
  rose: Flower2,
  globe: Globe,
  bye: Hand,
  field: Layers,
  secret: LockKeyhole,
  swipe: MoveRight,
  battle: Swords,
};
function symbol(key: string) {
  return marks[key as keyof typeof marks] ?? Heart;
}
export function BadgeIcon({ badge }: { badge: Pick<Badge, "symbol" | "goal" | "repeat"> }) {
  const Mark = symbol(badge.symbol);
  const multiplier = Math.max(badge.goal, badge.repeat ?? 0);
  const tiered = multiplier > 1;
  return (
    <svg
      viewBox="0 0 64 64"
      className="h-16 w-16 shrink-0"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#ffe6ef" />
      <Mark
        x={tiered ? 16 : 12}
        y={tiered ? 7 : 12}
        width={tiered ? 32 : 40}
        height={tiered ? 32 : 40}
        color="#30243a"
        fill="#ff8caf"
        strokeWidth={1.4}
      />
      {tiered && (
        <>
          <rect x="11" y="40" width="42" height="19" rx="9.5" fill="#30243a" />
          <text
            x="32"
            y="54"
            textAnchor="middle"
            fontSize="14"
            fontWeight="700"
            fontFamily="sans-serif"
            fill="#fff"
          >
            ×{multiplier}
          </text>
        </>
      )}
    </svg>
  );
}
function AchievementReveal({
  badge,
  userId,
  awards,
}: {
  badge: Badge;
  userId: string;
  awards: Badge[];
}) {
  // Start feedback when the toast's badge actually mounts, not while the
  // toast is still being scheduled. This also works with reduced motion.
  useEffect(() => {
    triggerAchievementHaptic(userId, awards);
  }, [userId, awards]);
  return (
    <span className="ob-achievement-reveal" aria-hidden="true">
      <span className="ob-achievement-halo" />
      <span className="ob-achievement-halo ob-achievement-halo-second" />
      <span className="ob-achievement-mark">
        <BadgeIcon badge={badge} />
      </span>
    </span>
  );
}

// The server's seen flag survives visits; this prevents repeat celebrations while
// acknowledgement is in flight or a query refetch returns the same new award.
const announcedAwards = new Set<string>();

export function BadgeCollection({
  username,
  publicView = false,
}: {
  username: string;
  publicView?: boolean;
}) {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: publicView ? ["public-badges", username] : ["my-badges", user?.id],
    queryFn: async () =>
      publicView
        ? ((
            await engagementRpc<{ badges: Badge[] } | null>("ob_public_badges", {
              p_username: username,
            })
          )?.badges ?? [])
        : engagementRpc<Badge[]>("ob_my_badges"),
  });
  const rarity = useQuery({
    queryKey: ["badge-rarity", user?.id],
    queryFn: () => engagementRpc<Record<string, number | null>>("ob_badge_rarity"),
    enabled: !publicView && !!user?.id,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  if (q.isPending) return <AchievementsSkeleton publicView={publicView} />;
  if (q.isError)
    return (
      <p role="alert">
        Badges unavailable. <button onClick={() => void q.refetch()}>Try again</button>
      </p>
    );
  return (
    <section className="ob-content-reveal">
      <h2 className="mb-3 text-xl font-bold">
        {publicView ? "Earned badges" : "Your badge collection"}
      </h2>
      {!publicView && rarity.isError && (
        <p className="mb-3 text-sm text-muted-foreground">
          Badge rarity is temporarily unavailable.{" "}
          <button className="underline" onClick={() => void rarity.refetch()}>
            Try again
          </button>
        </p>
      )}
      {!q.data.length && <p>No badges to show yet.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {(publicView ? q.data : newestBadgesFirst(q.data)).map((b) => (
          <article
            id={"badge-" + b.slug}
            key={b.slug}
            className="flex gap-3 rounded-xl border bg-card p-3"
          >
            <div className={!publicView && !b.earned ? "grayscale opacity-60" : ""}>
              <BadgeIcon badge={b} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold">{b.name}</h3>
              <p className="text-sm">{b.description}</p>
              {!publicView && (
                <div className="mt-1 flex flex-col items-start gap-1">
                  {!b.earned && (
                    <div className="mt-1 flex w-full min-w-0 items-center gap-2">
                      <progress
                        className="achievement-progress min-w-0"
                        aria-label={b.name}
                        max={b.goal}
                        value={b.progress}
                      />
                      <small className="shrink-0 whitespace-nowrap tabular-nums">
                        {b.progress} / {b.goal}
                      </small>
                    </div>
                  )}
                  {badgeRarityLabel(rarity.data?.[b.slug]) && (
                    <span
                      className="mt-1 text-xs leading-snug text-muted-foreground"
                      data-badge-rarity
                    >
                      {badgeRarityLabel(rarity.data?.[b.slug])}
                    </span>
                  )}
                  {b.earned && <AchievementSharing badge={b} username={username} />}
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
      {!publicView && (
        <Link className="mt-4 inline-block underline" to="/profile/$username" params={{ username }}>
          View public badges
        </Link>
      )}
    </section>
  );
}
export function EngagementActivity() {
  const { user } = useAuth();
  const id = user?.id;
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["my-badges", id],
    queryFn: () => engagementRpc<Badge[]>("ob_my_badges"),
    enabled: !!id,
    refetchInterval: 120000,
  });
  useEffect(() => {
    if (!id) return;
    let previous = 0;
    function visit() {
      if (document.visibilityState !== "visible" || Date.now() - previous < 60000) return;
      previous = Date.now();
      void engagementRpc("ob_visit").catch(() => {});
    }
    const url = new URL(window.location.href);
    const notice = url.searchParams.get("notice");
    if (notice && /^[0-9a-f-]{36}$/i.test(notice))
      void engagementRpc("ob_notice_open", { p_id: notice }).catch(() => {});
    visit();
    document.addEventListener("visibilitychange", visit);
    window.addEventListener("pointerdown", visit, { passive: true });
    window.addEventListener("keydown", visit);
    return () => {
      document.removeEventListener("visibilitychange", visit);
      window.removeEventListener("pointerdown", visit);
      window.removeEventListener("keydown", visit);
    };
  }, [id]);
  useEffect(() => {
    const fresh = q.data?.filter((b) => b.new && b.earned);
    if (!id || !fresh?.length) return;
    const unannounced = newestBadgesFirst(fresh).filter((b) => {
      if (b.historical) return false;
      const key = JSON.stringify([id, b.slug, b.earned]);
      if (announcedAwards.has(key)) return false;
      announcedAwards.add(key);
      return true;
    });
    if (unannounced.length) {
      void qc.invalidateQueries({ queryKey: ["badge-rarity", id] });
      const b = unannounced[0]!;
      toast.success(
        unannounced.length === 1
          ? "Achievement unlocked!"
          : unannounced.length + " new achievements!",
        {
          id: "badge-" + id + "-" + b.slug + "-" + b.earned,
          className: "ob-achievement-toast",
          icon: <AchievementReveal badge={b} userId={id} awards={unannounced} />,
          description: (
            <span className="ob-achievement-copy">
              <strong>{b.name}</strong>
              <span>
                {unannounced.length === 1
                  ? b.description
                  : `And ${unannounced.length - 1} more. You've bin busy!`}
              </span>
            </span>
          ),
          duration: 6000,
          action: {
            label: "View",
            onClick: () => {
              window.location.href = "/my-onlybins?section=achievements#badge-" + b.slug;
            },
          },
        },
      );
    }
    void Promise.all(fresh.map((b) => engagementRpc("ob_seen_badge", { p_slug: b.slug })))
      .then(() => qc.invalidateQueries({ queryKey: ["my-badges", id] }))
      .catch(() => {});
  }, [id, q.data, qc]);
  return null;
}
