import { supabase } from "@/integrations/supabase/client";
import { legalRelease } from "@/lib/legal-release";
import {
  declarationIssue,
  matchesLegalRelease,
  type SignupDeclarations,
} from "@/lib/signup-legal";

// Narrow RPC adapter; generated Supabase files remain untouched.
type LegalClient = {
  rpc: (
    name: string,
    args?: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: unknown }>;
};
const client = supabase as unknown as LegalClient;

export function hasCurrentAgreement(value: unknown): boolean {
  return (
    matchesLegalRelease(value, legalRelease) &&
    (value as Record<string, unknown>)["accepted"] === true
  );
}

export async function readOwnAgreement() {
  const { data, error } = await client.rpc("onlybins_my_legal_status");
  if (error)
    throw new Error(
      "We could not check your Terms agreement. Please try again.",
    );
  return data;
}

export async function acceptCurrentAgreement(declarations: SignupDeclarations) {
  const issue = declarationIssue(declarations);
  if (issue) throw new Error(issue);
  if (legalRelease.status !== "published")
    throw new Error("The launch documents are still being prepared.");
  const { data, error } = await client.rpc("onlybins_accept_current_legal", {
    _release_id: legalRelease.id,
    _terms_version: legalRelease.termsVersion,
    _privacy_version: legalRelease.privacyVersion,
    _terms_sha256: legalRelease.termsSha256,
    _privacy_sha256: legalRelease.privacySha256,
    _terms_accepted: declarations.terms,
    _age_18_confirmed: declarations.adult,
  });
  if (error || !hasCurrentAgreement(data))
    throw new Error(
      "We could not record your agreement. Refresh the page and try again.",
    );
  return data;
}

export async function requireCurrentAgreement() {
  if (!hasCurrentAgreement(await readOwnAgreement()))
    throw new Error(
      "Please accept the current Terms and confirm you are 18 or over before uploading or voting.",
    );
}
