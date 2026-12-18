import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/onlybins";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError, pageHead, validatePassword } from "@/lib/bins";

export const Route = createFileRoute("/reset-password")({
  head: () =>
    pageHead("Choose a new password", "Set a new password for your OnlyBins account.", {
      noindex: true,
    }),
  component: Reset,
});
function Reset() {
  const navigate = useNavigate();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    const issue = validatePassword(pw);
    if (issue) {
      setErr(issue);
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) {
      setErr(
        /session/i.test(error.message)
          ? "This reset link has expired. Request a new one from Sign in."
          : friendlyError(error),
      );
      return;
    }
    navigate({ to: "/my-onlybins", replace: true });
  }
  return (
    <div className="form-layout">
      <PageHeading title="Choose a new password" subtitle="Nearly there." />
      <form onSubmit={submit}>
        <label className="field full">
          New password
          <input type="password" required value={pw} onChange={(e) => setPw(e.target.value)} />
        </label>
        <p role="alert" className="text-destructive text-sm mt-4">
          {err}
        </p>
        <div className="form-actions">
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save password"}
          </Button>
        </div>
      </form>
    </div>
  );
}
