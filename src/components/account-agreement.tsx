import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { SignupLegalFields } from "@/components/signup-legal-fields";
import { useAuth } from "@/hooks/use-auth";
import {
  acceptCurrentAgreement,
  hasCurrentAgreement,
  readOwnAgreement,
} from "@/lib/account-legal";
import { legalRelease } from "@/lib/legal-release";

export function AccountAgreementGate({
  children,
  allowRead = false,
}: {
  children: ReactNode;
  allowRead?: boolean;
}) {
  const { user } = useAuth();
  return (
    <AccountAgreementState
      key={`${user?.id ?? "signed-out"}:${legalRelease.id}`}
      allowRead={allowRead}
    >
      {children}
    </AccountAgreementState>
  );
}

function AccountAgreementState({
  children,
  allowRead,
}: {
  children: ReactNode;
  allowRead: boolean;
}) {
  const { user, ready, signOut } = useAuth();
  const qc = useQueryClient();
  const [declarations, setDeclarations] = useState({
    terms: false,
    adult: false,
  });
  const [message, setMessage] = useState("");
  const key = ["legal-agreement", user?.id, legalRelease.id];
  const status = useQuery({
    queryKey: key,
    queryFn: readOwnAgreement,
    enabled: !!user && legalRelease.status === "published",
    staleTime: 0,
  });
  const save = useMutation({
    mutationFn: () => acceptCurrentAgreement(declarations),
    onSuccess: (data) => {
      qc.setQueryData(key, data);
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: () =>
      setMessage(
        "Your agreement was not recorded. Refresh and try again, or contact support.",
      ),
  });
  if (!ready) return <p role="status">Checking sign-in…</p>;
  if (!user) return <>{children}</>;
  if (legalRelease.status === "published" && status.isPending)
    return (
      <>
        {allowRead && children}
        <p role="status">Checking your Terms agreement…</p>
      </>
    );
  if (legalRelease.status === "published" && status.isError)
    return (
      <>
        {allowRead && children}
        <div role="alert" className="agreement-panel">
          <p>We could not check your Terms agreement.</p>
          <Button onClick={() => void status.refetch()}>Try again</Button>
          <p>
            <a href="mailto:support@onlybins.app">Contact support</a>
          </p>
        </div>
      </>
    );
  if (hasCurrentAgreement(status.data)) return <>{children}</>;
  function submit(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    save.mutate();
  }
  return (
    <>
      {allowRead && children}
      <section
        className="agreement-panel"
        aria-labelledby="account-agreement-title"
      >
        <h2 id="account-agreement-title">Before your next upload or vote</h2>
        <p>
          Please review the launch Terms and confirm you are 18 or over. We
          record your agreement now; it is not backdated to beta testing.
        </p>
        <form onSubmit={submit}>
          <SignupLegalFields
            context="rollout"
            value={declarations}
            onChange={setDeclarations}
          />
          <Button
            type="submit"
            disabled={
              save.isPending ||
              !declarations.terms ||
              !declarations.adult ||
              legalRelease.status !== "published"
            }
          >
            {save.isPending ? "Saving…" : "Agree and continue"}
          </Button>
        </form>
        {message && <p role="alert">{message}</p>}
        <p>
          You can still read your account details and request account closure
          through <a href="mailto:support@onlybins.app">support</a>.
        </p>
        <Button type="button" variant="link" onClick={() => void signOut()}>
          Sign out
        </Button>
      </section>
    </>
  );
}
