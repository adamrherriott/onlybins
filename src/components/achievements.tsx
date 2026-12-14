import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  HeartHandshake,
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
} from "lucide-react";
import { engagementRpc } from "@/lib/engagement";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "./ui/button";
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
async function shareBadge(b: Badge, username: string) {
  const { wrapText } = await import("@/lib/bin-sharing");
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 600;
  const ctx = c.getContext("2d");
  if (!ctx) throw Error("Cards are unavailable in this browser.");
  ctx.fillStyle = "#fff9fc";
  ctx.fillRect(0, 0, 900, 600);
  const icon = document
    .getElementById("badge-" + b.slug)
    ?.querySelector("svg")
    ?.cloneNode(true) as SVGElement | undefined;
  if (!icon) throw new Error("Badge artwork unavailable.");
  icon.setAttribute("width", "168");
  icon.setAttribute("height", "168");
  icon.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const glyph = new Image();
  glyph.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(icon));
  await glyph.decode();
  ctx.drawImage(glyph, 48, 48, 168, 168);
  ctx.fillStyle = "#20192d";
  ctx.font = "bold 40px sans-serif";
  ctx.fillText("OnlyBins", 245, 142);
  ctx.font = "bold 52px sans-serif";
  wrapText(b.name, 805, (t) => ctx.measureText(t).width).forEach((s, i) =>
    ctx.fillText(s, 48, 302 + i * 58),
  );
  ctx.font = "28px sans-serif";
  wrapText(b.description, 805, (t) => ctx.measureText(t).width).forEach((s, i) =>
    ctx.fillText(s, 48, 437 + i * 34),
  );
  ctx.fillText("@" + username, 48, 550);
  const blob = await new Promise<Blob>((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(Error("Card unavailable."))), "image/png"),
  );
  const file = new File([blob], "onlybins-" + b.slug + ".png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: b.name });
    return;
  }
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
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
  const share = useMutation({
    mutationFn: (b: Badge) => shareBadge(b, username),
    onError: (e) => {
      if (e.name !== "AbortError") toast.error("Couldn’t share this badge. Please try again.");
    },
  });
  if (q.isPending) return <p>Loading badges…</p>;
  if (q.isError)
    return (
      <p role="alert">
        Badges unavailable. <button onClick={() => void q.refetch()}>Try again</button>
      </p>
    );
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">
        {publicView ? "Earned badges" : "Your badge collection"}
      </h2>
      {!q.data.length && <p>No badges to show yet.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {q.data.map((b) => (
          <article
            id={"badge-" + b.slug}
            key={b.slug}
            className="flex gap-3 rounded-xl border bg-card p-3"
          >
            <div className={!publicView && !b.earned ? "grayscale opacity-60" : ""}>
              <BadgeIcon badge={b} />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold">{b.name}</h3>
              <p className="text-sm">{b.description}</p>
              {!publicView &&
                (b.earned ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => share.mutate(b)}
                  >
                    Share badge
                  </Button>
                ) : (
                  <div className="mt-1">
                    <progress
                      className="achievement-progress"
                      aria-label={b.name}
                      max={b.goal}
                      value={b.progress}
                    />
                    <small className="ml-2">
                      {b.progress} / {b.goal}
                    </small>
                  </div>
                ))}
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
    const fresh = q.data?.filter((b) => b.new);
    if (!id || !fresh?.length) return;
    const b = fresh[0]!;
    toast.success(
      fresh.length === 1 ? "Badge unlocked · " + b.name : fresh.length + " new badges!",
      {
        id: "badge-" + id + "-" + b.slug,
        action: {
          label: "View",
          onClick: () => {
            window.location.href = "/my-onlybins?section=achievements#badge-" + b.slug;
          },
        },
      },
    );
    void Promise.all(fresh.map((b) => engagementRpc("ob_seen_badge", { p_slug: b.slug })))
      .then(() => qc.invalidateQueries({ queryKey: ["my-badges", id] }))
      .catch(() => {});
  }, [id, q.data, qc]);
  return null;
}
