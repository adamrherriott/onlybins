import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/onlybins";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError, pageHead } from "@/lib/bins";
import { SignupLegalFields } from "@/components/signup-legal-fields";
import { registerWithLegalAgreement } from "@/lib/signup-legal";
import { legalRelease } from "@/lib/legal-release";

import { emailUpdatesLabel } from "@/lib/communication-preferences";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>) => {
    const search: { redirect?: string; verification?: "expired" } = {};
    if (s["verification"] === "expired") search.verification = "expired";
    const redirect = s["redirect"];
    if (
      typeof redirect === "string" &&
      redirect.startsWith("/") &&
      !redirect.startsWith("//") &&
      !redirect.includes("\\") &&
      !/\p{Cc}/u.test(redirect)
    )
      search.redirect = redirect;
    return search;
  },
  head: () =>
    pageHead("Sign in", "Sign in or join OnlyBins to share the world’s hottest bins.", {
      path: "/auth",
      noindex: true,
    }),
  component: AuthPage,
});
function AuthPage() {
  const { redirect, verification } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "forgot" | "check-email">(
    verification === "expired" ? "check-email" : "in",
  );
  const [cooldown, setCooldown] = useState(false);
  const resendInFlight = useRef(false);
  const [f, setF] = useState({
    email: "",
    password: "",
    username: "",
    display: "",
  });
  const [busy, setBusy] = useState(false);
  const [declarations, setDeclarations] = useState({
    terms: false,
    adult: false,
  });
  const [emailUpdates, setEmailUpdates] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const confirmationHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (mode === "check-email") {
      window.scrollTo({ top: 0, behavior: "instant" });
      confirmationHeading.current?.focus({ preventScroll: true });
    }
  }, [mode]);

  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown(false), 60_000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function resendVerification(e: FormEvent) {
    e.preventDefault();
    if (resendInFlight.current || cooldown) return;
    resendInFlight.current = true;
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: f.email.trim(),
        options: { emailRedirectTo: window.location.origin },
      });
      if (error?.status === 429) {
        setCooldown(true);
        setErr("Please wait a minute before requesting another link.");
        return;
      }
      if (error && (!error.status || error.status >= 500)) throw error;
      setCooldown(true);
      setMsg(
        "If an account is waiting for verification at that address, a new link is on its way. Check your inbox and junk folder.",
      );
    } catch {
      setErr("We couldn’t request a new link right now. Please try again.");
    } finally {
      resendInFlight.current = false;
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({
          email: f.email,
          password: f.password,
        });
        if (error?.code === "email_not_confirmed") {
          changeMode("check-email");
          return;
        }
        if (error) throw error;
        navigate({ to: redirect ?? "/my-onlybins", replace: true });
      } else if (mode === "up") {
        await registerWithLegalAgreement(f, { ...declarations, emailUpdates });
        setDeclarations({ terms: false, adult: false });
        setF((fields) => ({ ...fields, password: "", username: "", display: "" }));
        setEmailUpdates(false);
        setMode("check-email");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(f.email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setMsg("If that email has an account, a reset link is on its way.");
      }
    } catch (x) {
      setErr(friendlyError(x));
    } finally {
      setBusy(false);
    }
  }
  function changeMode(next: "in" | "up" | "forgot" | "check-email") {
    setMode(next);
    setF((fields) => ({ ...fields, password: "" }));
    if (verification === "expired") {
      void navigate({ to: "/auth", search: redirect ? { redirect } : {}, replace: true });
    }
    setEmailUpdates(false);
    setDeclarations({ terms: false, adult: false });
    setErr("");
    setMsg("");
  }
  const field = (k: keyof typeof f, label: string, type = "text") => (
    <label className="field full">
      {label}
      <input
        required={k !== "display"}
        type={type}
        value={f[k]}
        onChange={(e) => setF({ ...f, [k]: e.target.value })}
      />
    </label>
  );
  if (mode === "check-email") {
    return (
      <section
        className="mx-auto grid min-h-[60svh] max-w-sm place-items-center px-5 py-10 text-center"
        aria-labelledby="signup-confirmation-heading"
      >
        <div className="space-y-4">
          <Mail aria-hidden="true" className="mx-auto size-10 text-primary" />
          <h1
            id="signup-confirmation-heading"
            ref={confirmationHeading}
            tabIndex={-1}
            className="text-3xl font-bold focus:outline-none"
          >
            Verify your email
          </h1>
          <p>
            {verification === "expired"
              ? "This verification link has expired or is invalid. Request a new one below."
              : "Open the link in your confirmation email to verify your account. If you can’t find it, check your junk folder or request a new link."}
          </p>
          <form onSubmit={resendVerification} className="space-y-4">
            {field("email", "Email", "email")}
            {err && (
              <p role="alert" className="text-destructive text-sm">
                {err}
              </p>
            )}
            <p role="status" className="text-sm">
              {msg}
            </p>
            <Button type="submit" disabled={busy || cooldown}>
              {busy
                ? "Requesting…"
                : cooldown
                  ? "Try again in a minute"
                  : "Resend verification email"}
            </Button>
          </form>
          <Button type="button" variant="link" disabled={busy} onClick={() => changeMode("in")}>
            Back to sign in
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="form-layout">
      <PageHeading
        title={
          mode === "up" ? "Join OnlyBins" : mode === "forgot" ? "Reset password" : "Welcome back"
        }
        subtitle="Some bins deserve to be seen."
      />
      <form onSubmit={submit}>
        <div className="form-grid">
          {field("email", "Email", "email")}
          {mode !== "forgot" && field("password", "Password", "password")}
          {mode === "up" && (
            <>
              {field("username", "Username")}
              {field("display", "Display name (optional)")}
            </>
          )}
        </div>
        {mode === "up" && (
          <>
            <SignupLegalFields value={declarations} onChange={setDeclarations} />
            <label className="mt-3 flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                checked={emailUpdates}
                onChange={(event) => setEmailUpdates(event.target.checked)}
              />
              {emailUpdatesLabel}
            </label>
            <p className="mt-1 text-sm text-muted-foreground">
              We currently send essential account emails only. Change your choice in My OnlyBins.
            </p>
          </>
        )}
        <p role="alert" className="text-destructive text-sm mt-4">
          {err}
        </p>
        <p role="status" className="text-sm mt-2">
          {msg}
        </p>
        <div className="form-actions">
          <Button
            type="submit"
            disabled={busy || (mode === "up" && legalRelease.status !== "published")}
          >
            {busy
              ? "Please wait…"
              : mode === "in"
                ? "Sign in"
                : mode === "up"
                  ? "Create account"
                  : "Send reset link"}
          </Button>
        </div>
      </form>
      <div className="flex flex-wrap gap-3 mt-6 text-sm">
        {mode !== "in" && (
          <Button variant="link" disabled={busy} onClick={() => changeMode("in")}>
            Sign in
          </Button>
        )}
        {mode !== "up" && (
          <Button variant="link" disabled={busy} onClick={() => changeMode("up")}>
            Create an account
          </Button>
        )}
        {mode === "in" && (
          <Button variant="link" disabled={busy} onClick={() => changeMode("check-email")}>
            Resend verification email
          </Button>
        )}
        {mode !== "forgot" && (
          <Button variant="link" disabled={busy} onClick={() => changeMode("forgot")}>
            Forgot password?
          </Button>
        )}
      </div>
    </div>
  );
}
