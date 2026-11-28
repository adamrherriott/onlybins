import { supabase } from "@/integrations/supabase/client";
import { normaliseUsername, validatePassword, validateUsername } from "@/lib/bins";
import { legalRelease, type LegalRelease } from "@/lib/legal-release";

import { emailUpdatesVersion } from "./communication-preferences";

export type SignupDeclarations = { terms: boolean; adult: boolean; emailUpdates?: boolean };
type SignupFields = {
  email: string;
  password: string;
  username: string;
  display: string;
};
type LegalStatusClient = {
  rpc: (name: "onlybins_signup_legal_status") => PromiseLike<{ data: unknown; error: unknown }>;
};

export function declarationIssue(declarations: SignupDeclarations): string | null {
  if (declarations.terms !== true) return "Please agree to the Terms of Use to create an account.";
  if (declarations.adult !== true)
    return "You must confirm that you are 18 or over to create an account.";
  return null;
}

export function matchesLegalRelease(value: unknown, release: LegalRelease): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const status = value as Record<string, unknown>;
  return (
    status["enabled"] === true &&
    status["release_id"] === release.id &&
    status["terms_version"] === release.termsVersion &&
    status["privacy_version"] === release.privacyVersion &&
    status["terms_sha256"] === release.termsSha256 &&
    status["privacy_sha256"] === release.privacySha256
  );
}

export async function registerWithLegalAgreement(
  fields: SignupFields,
  declarations: SignupDeclarations,
) {
  const issue =
    declarationIssue(declarations) ??
    validateUsername(fields.username) ??
    validatePassword(fields.password);
  if (issue) throw new Error(issue);
  if (legalRelease.status !== "published")
    throw new Error(
      "New registrations will open when our Terms of Use and Privacy Notice are ready.",
    );

  // This RPC is intentionally kept in a narrow adapter until Supabase regenerates
  // its types. It returns public release details only, never acceptance records.
  const statusClient = supabase as unknown as LegalStatusClient;
  const { data, error } = await statusClient.rpc("onlybins_signup_legal_status");
  if (error || !matchesLegalRelease(data, legalRelease)) {
    throw new Error(
      "Registration is temporarily unavailable. Please refresh the page and try again.",
    );
  }
  const username = normaliseUsername(fields.username);
  const { data: available, error: usernameError } = await supabase.rpc("username_available", {
    _username: username,
  });
  if (usernameError) throw new Error("We could not check that username. Please try again.");
  if (available === false) throw new Error("That username is taken. Try another.");
  const result = await supabase.auth.signUp({
    email: fields.email,
    password: fields.password,
    options: {
      emailRedirectTo: window.location.origin,
      data: {
        ...(declarations.emailUpdates === true && { onlybins_email_updates: emailUpdatesVersion }),
        username,
        display_name: fields.display,
        onlybins_legal: {
          release_id: legalRelease.id,
          terms_version: legalRelease.termsVersion,
          privacy_version: legalRelease.privacyVersion,
          terms_accepted: true,
          age_18_confirmed: true,
        },
      },
    },
  });
  if (result.error) throw result.error;
  return result;
}
