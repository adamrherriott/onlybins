import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { Heart, X } from "lucide-react";
import { toast } from "sonner";
import { seasonalEgg, type SeasonalEgg } from "@/lib/easter-eggs";

const seenKey = "onlybins-seasonal-egg-seen";
const publicPages = new Set(["/", "/about", "/map", "/speed-dating", "/binboard", "/binfluencers"]);

export function SeasonalSurprise() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const eligible =
    publicPages.has(pathname) || pathname.startsWith("/bin/") || pathname.startsWith("/profile/");
  const [visible, setVisible] = useState<SeasonalEgg | null>(null);
  const seenThisMount = useRef<string | null>(null);
  const dismissed = useRef<string | null>(null);

  useEffect(() => {
    function refresh() {
      const egg = seasonalEgg(new Date());
      if (!egg) {
        setVisible(null);
        return;
      }
      if (!eligible || document.visibilityState !== "visible") return;
      if (dismissed.current === egg.key) {
        setVisible(null);
        return;
      }
      if (seenThisMount.current === egg.key) return;
      setVisible(null);
      try {
        if (localStorage.getItem(seenKey) === egg.key) return;
        localStorage.setItem(seenKey, egg.key);
      } catch {
        // Storage can be blocked; the in-memory guard still avoids repeats in this app session.
      }
      seenThisMount.current = egg.key;
      setVisible(egg);
    }
    refresh();
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [eligible]);

  if (!eligible || !visible) return null;
  return (
    <aside
      aria-label="OnlyBins surprise"
      className="mb-4 flex items-start gap-3 rounded-xl border bg-accent p-3 text-sm text-accent-foreground"
    >
      <Heart className="mt-0.5 shrink-0 text-primary" size={18} aria-hidden="true" />
      <p className="min-w-0 flex-1" role="status">
        {visible.message}
      </p>
      <button
        type="button"
        aria-label="Dismiss surprise"
        className="shrink-0 rounded p-1 focus-visible:outline-2"
        onClick={() => {
          dismissed.current = visible.key;
          setVisible(null);
        }}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </aside>
  );
}

// Ordinary button activation also works with a keyboard. No navigation or account action is intercepted.
export function SecretTap({
  children,
  taps,
  message,
  label,
  className,
}: {
  children: ReactNode;
  taps: number;
  message: string;
  label: string;
  className?: string;
}) {
  const count = useRef(0);
  return (
    <button
      type="button"
      aria-label={label}
      className={className}
      onClick={() => {
        count.current++;
        if (count.current === taps) {
          count.current = 0;
          toast("You found an Easter egg!", {
            description: message,
            duration: 8000,
            position: "top-center",
            closeButton: true,
            icon: <Heart size={28} fill="currentColor" aria-hidden="true" />,
            className: "onlybins-secret-toast",
          });
        }
      }}
    >
      {children}
    </button>
  );
}
