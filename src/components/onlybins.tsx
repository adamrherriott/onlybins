import type { ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  Compass,
  Camera,
  Trophy,
  Crown,
  UserRound,
  Trash2,
  ShieldCheck,
  LogOut,
  LogIn,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { PublicLegalMenu } from "@/components/legal-links";

const links = [
  { to: "/", label: "Discover", icon: Compass },
  { to: "/upload", label: "Upload", icon: Camera },
  { to: "/binboard", label: "The Binboard", icon: Trophy },
  { to: "/binfluencers", label: "Binfluencers", icon: Crown },
  { to: "/my-onlybins", label: "My OnlyBins", icon: UserRound },
] as const;
function Navigation({ mobile = false }: { mobile?: boolean }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const { isAdmin } = useAuth();
  return (
    <nav
      className={mobile ? "mobile-nav" : "desktop-nav flex items-center gap-2"}
      aria-label={mobile ? "Mobile navigation" : "Main navigation"}
    >
      {links.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          className={`nav-link ${pathname === to ? "active" : ""}`}
          aria-current={pathname === to ? "page" : undefined}
        >
          <Icon />
          <span>{label}</span>
        </Link>
      ))}
      {isAdmin && !mobile && (
        <Link
          to="/moderation"
          className={`nav-link ${pathname === "/moderation" ? "active" : ""}`}
        >
          <ShieldCheck />
          <span>Moderation</span>
        </Link>
      )}
    </nav>
  );
}
function Account() {
  const { user, ready, profile, signOut, isAdmin } = useAuth();
  if (!ready)
    return (
      <Loader2
        className="animate-spin text-muted-foreground"
        aria-label="Checking sign-in"
      />
    );
  if (!user)
    return (
      <div className="public-account-actions">
        <PublicLegalMenu />
        <Button asChild size="sm" className="rounded-full">
          <Link to="/auth">
            <LogIn /> Sign in
          </Link>
        </Button>
      </div>
    );
  return (
    <div className="flex items-center gap-2">
      {isAdmin && (
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="mobile-moderation-link rounded-full"
          aria-label="Moderation"
        >
          <Link to="/moderation">
            <ShieldCheck />
          </Link>
        </Button>
      )}
      <Link
        to="/my-onlybins"
        className="text-sm font-semibold hidden sm:inline"
      >
        @{profile?.username ?? "…"}
      </Link>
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
  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <Link to="/" className="brand" aria-label="OnlyBins home">
            <span className="brand-icon">
              <Trash2 strokeWidth={2.2} />
            </span>
            <span>
              Only<span>Bins</span>
            </span>
          </Link>
          <Navigation />
          <Account />
        </div>
      </header>
      <main className="main-content">
        {import.meta.env["VITE_ONLYBINS_ISOLATED_TEST"] === "true" && (
          <aside className="legal-draft" aria-label="Test app">
            Test app — accounts and uploads are separate from OnlyBins.
          </aside>
        )}
        {children}
        <footer className="app-footer">
          <span>Some bins deserve to be seen.</span>
          <span>OnlyBins · Snap it. Rate it. Love it.</span>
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
export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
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
