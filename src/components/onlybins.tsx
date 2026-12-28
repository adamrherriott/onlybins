import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  Compass,
  Earth,
  HeartHandshake,
  Camera,
  Trophy,
  Crown,
  UserRound,
  ShieldCheck,
  LogOut,
  LogIn,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { LegalLinks, PublicLegalMenu } from "@/components/legal-links";
import { SeasonalSurprise, SecretTap } from "@/components/easter-eggs";
import { useFooterReturn } from "@/lib/use-browse-state";
import { BRAND } from "@/lib/brand";
import { useRouteChunkWarmup } from "@/hooks/use-route-chunk-warmup";

const links = [
  { to: "/", label: "Discover", icon: Compass },
  { to: "/map", label: "Map", icon: Earth },
  { to: "/speed-dating", label: "Speed Dating", icon: HeartHandshake },
  { to: "/upload", label: "Upload", icon: Camera },
  { to: "/binboard", label: "The Binboard", icon: Trophy },
  { to: "/binfluencers", label: "Binfluencers", icon: Crown },
  { to: "/my-onlybins", label: "My OnlyBins", icon: UserRound },
] as const;
const mobileLabels: Record<string, string> = {
  "/speed-dating": "Speed Dating",
  "/binboard": "Binboard",
  "/my-onlybins": "Account",
};
export function Navigation({ mobile = false }: { mobile?: boolean }) {
  const { isAdmin } = useAuth();
  const warm = useRouteChunkWarmup();
  return (
    <nav
      className={mobile ? "mobile-nav" : "desktop-nav flex items-center gap-2"}
      aria-label={mobile ? "Mobile navigation" : "Main navigation"}
    >
      {links.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          {...warm(to)}
          className="nav-link"
          activeOptions={{ exact: true, includeSearch: false }}
          activeProps={{ className: "active" }}
          aria-label={label}
        >
          <Icon />
          <span>
            {mobile && to === "/binfluencers" ? (
              <>
                Bin
                <wbr />
                fluencers
              </>
            ) : mobile ? (
              (mobileLabels[to] ?? label)
            ) : (
              label
            )}
          </span>
        </Link>
      ))}
      {isAdmin && !mobile && (
        <Link
          to="/admin"
          className="nav-link"
          activeOptions={{ exact: true, includeSearch: false }}
          activeProps={{ className: "active" }}
        >
          <ShieldCheck />
          <span>Admin</span>
        </Link>
      )}
    </nav>
  );
}
type InstallPrompt = Event & {
  prompt(): Promise<unknown>;
};

const installOfferKey = "onlybins-install-offer-seen";

function InstallOnlyBins({
  offerOnSignIn = false,
  nativePrompt,
  clearNativePrompt,
}: {
  offerOnSignIn?: boolean;
  nativePrompt: InstallPrompt | null;
  clearNativePrompt: () => void;
}) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const offer = useRef<HTMLDialogElement>(null);
  const instructions = useRef<HTMLDialogElement>(null);
  const [installed, setInstalled] = useState(false);
  const [appleMobile, setAppleMobile] = useState(false);

  useEffect(() => {
    const mode = window.matchMedia("(display-mode: standalone)");
    const ios = navigator as Navigator & { standalone?: boolean };
    const updateMode = () => setInstalled(mode.matches || ios.standalone === true);
    const finishInstall = () => {
      instructions.current?.close();
      offer.current?.close();
      setInstalled(true);
    };

    updateMode();
    setAppleMobile(
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1),
    );
    mode.addEventListener("change", updateMode);
    window.addEventListener("appinstalled", finishInstall);
    return () => {
      mode.removeEventListener("change", updateMode);
      window.removeEventListener("appinstalled", finishInstall);
    };
  }, []);

  useEffect(() => {
    if (!offerOnSignIn || installed || pathname === "/auth" || pathname === "/reset-password")
      return;
    if (!appleMobile && !(nativePrompt && window.matchMedia("(pointer: coarse)").matches)) return;
    try {
      if (window.localStorage.getItem(installOfferKey)) return;
    } catch {
      // Keep installation available through the header if storage is unavailable.
      return;
    }
    if (offer.current && !offer.current.open) offer.current.showModal();
  }, [appleMobile, installed, nativePrompt, offerOnSignIn, pathname]);

  function rememberInstallOffer() {
    try {
      window.localStorage.setItem(installOfferKey, "seen");
    } catch {
      // The install action still works when storage is unavailable.
    }
  }

  async function install() {
    rememberInstallOffer();
    offer.current?.close();
    clearNativePrompt();
    if (nativePrompt) {
      try {
        await nativePrompt.prompt();
        return;
      } catch {
        // Show manual instructions if the browser can no longer open its prompt.
      }
    }
    instructions.current?.showModal();
  }

  if (installed) return null;

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="shrink-0 rounded-full px-2 sm:px-3"
        aria-label="Install OnlyBins"
        onClick={() => void install()}
      >
        Install<span className="hidden xl:inline"> OnlyBins</span>
      </Button>
      {offerOnSignIn && (
        <dialog
          ref={offer}
          onClose={rememberInstallOffer}
          aria-labelledby="onlybins-install-offer-title"
          className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border bg-background p-5 text-foreground shadow-xl backdrop:bg-black/50"
        >
          <h2 id="onlybins-install-offer-title" className="text-lg font-semibold">
            Add OnlyBins to your Home Screen?
          </h2>
          <p className="mt-2 text-sm">Open OnlyBins straight from your Home Screen.</p>
          <form method="dialog" className="mt-4 flex flex-wrap justify-end gap-2">
            <Button type="submit" size="sm" variant="outline">
              Not now
            </Button>
            <Button type="button" size="sm" onClick={() => void install()}>
              {appleMobile ? "Show me how" : "Install OnlyBins"}
            </Button>
          </form>
        </dialog>
      )}
      <dialog
        ref={instructions}
        aria-labelledby="onlybins-install-title"
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border bg-background p-5 text-foreground shadow-xl backdrop:bg-black/50"
      >
        <h2 id="onlybins-install-title" className="text-lg font-semibold">
          Install OnlyBins
        </h2>
        <p className="mt-2 text-sm">
          {appleMobile
            ? "In Safari, open Share and tap Add to Home Screen. Turn on Open as Web App if shown, then tap Add."
            : "Open your browser menu and look for Install app or Add to Home screen."}
        </p>
        <p className="mt-2 text-sm">
          If you opened this link inside another app, open onlybins.app in your regular browser
          first.
        </p>
        <form method="dialog" className="mt-4 flex justify-end">
          <Button type="submit" size="sm">
            Done
          </Button>
        </form>
      </dialog>
    </>
  );
}

function Account() {
  const { user, ready, profile, signOut, isAdmin } = useAuth();
  const [nativePrompt, setNativePrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    function rememberPrompt(event: Event) {
      event.preventDefault();
      setNativePrompt(event as InstallPrompt);
    }
    function clearPrompt() {
      setNativePrompt(null);
    }
    window.addEventListener("beforeinstallprompt", rememberPrompt);
    window.addEventListener("appinstalled", clearPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", rememberPrompt);
      window.removeEventListener("appinstalled", clearPrompt);
    };
  }, []);

  const installProps = { nativePrompt, clearNativePrompt: () => setNativePrompt(null) };
  if (!ready)
    return <Loader2 className="animate-spin text-muted-foreground" aria-label="Checking sign-in" />;
  if (!user)
    return (
      <div className="public-account-actions">
        <PublicLegalMenu />
        <InstallOnlyBins {...installProps} />
        <Button asChild size="sm" className="rounded-full">
          <Link to="/auth">
            <LogIn /> Sign in / sign up
          </Link>
        </Button>
      </div>
    );
  return (
    <div className="account-actions flex items-center gap-2">
      {isAdmin && (
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="mobile-moderation-link rounded-full"
          aria-label="Admin"
        >
          <Link
            to="/admin"
            activeOptions={{ exact: true, includeSearch: false }}
            activeProps={{ className: "bg-accent" }}
          >
            <ShieldCheck />
          </Link>
        </Button>
      )}
      <Link to="/my-onlybins" className="text-sm font-semibold hidden sm:inline">
        @{profile?.username ?? "…"}
      </Link>
      <InstallOnlyBins {...installProps} offerOnSignIn />
      <Button
        variant="ghost"
        size="icon"
        className="rounded-full bg-accent"
        aria-label="Sign out"
        title="Sign out"
        onClick={() => void signOut()}
      >
        <LogOut />
      </Button>
    </div>
  );
}
export function AppShell({ children }: { children: ReactNode }) {
  const rememberFooter = useFooterReturn();
  const speedDating = useLocation({ select: (location) => location.pathname === "/speed-dating" });
  const pageContent = (
    <>
      {import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" && (
        <aside className="legal-draft" aria-label="Test app">
          Test app — accounts and uploads are separate from OnlyBins.
        </aside>
      )}
      <SeasonalSurprise />
      {children}
    </>
  );
  return (
    <>
      <a
        href="#main-content"
        className="ob-skip-link"
        onClick={(event) => {
          const main = document.getElementById("main-content");
          if (main) {
            event.preventDefault();
            main.focus();
          }
        }}
      >
        Skip to main content
      </a>
      <header className={speedDating ? "app-header date-page-header" : "app-header"}>
        <div className="header-inner">
          <Link to="/" className="brand" aria-label="OnlyBins home">
            <img
              className="brand-lockup"
              src={BRAND.logos.pink}
              width={292}
              height={89}
              alt="OnlyBins"
            />
          </Link>
          <Navigation />
          <Account />
        </div>
      </header>
      <main
        className={speedDating ? "main-content date-page-main" : "main-content"}
        id="main-content"
        tabIndex={-1}
      >
        {speedDating ? <div className="date-page-viewport">{pageContent}</div> : pageContent}
        <footer className="app-footer" onClickCapture={rememberFooter}>
          <div className="footer-brand">
            <img src={BRAND.logos.ink} alt="OnlyBins" width={292} height={89} />
            <p>{BRAND.journey}</p>
          </div>
          <LegalLinks label="Site information" />
          <SecretTap
            taps={5}
            label="OnlyBins copyright"
            message="You’ve officially hit rock bottom. Welcome to the bottom of the bin."
            className="rounded px-1 text-inherit focus-visible:outline-2"
          >
            © OnlyBins
          </SecretTap>
        </footer>
      </main>
      <Navigation mobile />
    </>
  );
}
export function PageHeading({
  title,
  subtitle,
  badge,
}: {
  title: string;
  subtitle: string;
  badge?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {badge}
    </div>
  );
}
export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="empty-state" role="status">
      <Loader2 className="animate-spin text-primary" size={32} />
      <p>{label}</p>
    </div>
  );
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="empty-state" role="alert">
      <h2>That didn’t work.</h2>
      <p>{message}</p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  );
}
export function StatusPill({ status }: { status: string }) {
  const label =
    status === "approved"
      ? "Live"
      : status === "pending"
        ? "Awaiting approval"
        : status === "rejected"
          ? "Not approved"
          : "Hidden";
  return <span className="demo-pill">{label}</span>;
}
