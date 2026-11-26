import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/onlybins";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError, pageHead } from "@/lib/bins";
import { SignupLegalFields } from "@/components/signup-legal-fields";
import { registerWithLegalAgreement } from "@/lib/signup-legal";
import { legalRelease } from "@/lib/legal-release";

export const Route = createFileRoute("/auth")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { redirect?: string | undefined } => ({
    redirect:
      typeof s["redirect"] === "string" &&
      s["redirect"].startsWith("/") &&
      !s["redirect"].startsWith("//")
        ? s["redirect"]
        : undefined,
  }),
  head: () =>
    pageHead(
      "Sign in",
      "Sign in or join OnlyBins to share the world’s hottest bins.",
    ),
  component: AuthPage,
});
function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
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
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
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
        if (error) throw error;
        navigate({ to: redirect ?? "/my-onlybins", replace: true });
      } else if (mode === "up") {
        await registerWithLegalAgreement(f, declarations);
        setDeclarations({ terms: false, adult: false });
        setMsg("Check your email to confirm your account, then sign in.");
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
  function changeMode(next: "in" | "up" | "forgot") {
    setMode(next);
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
  return (
    <div className="form-layout">
      <PageHeading
        title={
          mode === "up"
            ? "Join OnlyBins"
            : mode === "forgot"
              ? "Reset password"
              : "Welcome back"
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
          <SignupLegalFields value={declarations} onChange={setDeclarations} />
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
            disabled={
              busy || (mode === "up" && legalRelease.status !== "published")
            }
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
          <Button
            variant="link"
            disabled={busy}
            onClick={() => changeMode("in")}
          >
            Sign in
          </Button>
        )}
        {mode !== "up" && (
          <Button
            variant="link"
            disabled={busy}
            onClick={() => changeMode("up")}
          >
            Create an account
          </Button>
        )}
        {mode !== "forgot" && (
          <Button
            variant="link"
            disabled={busy}
            onClick={() => changeMode("forgot")}
          >
            Forgot password?
          </Button>
        )}
      </div>
    </div>
  );
}
