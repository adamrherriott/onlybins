import type { SupabaseClient } from "@supabase/supabase-js";
import { hasCurrentAgreement } from "./account-legal";
import type { Database } from "@/integrations/supabase/types";
import { canEditLocation, sameLocation, type LocationChange } from "./bin-location";

const changed =
  "This bin has changed or is no longer available. Close the editor and refresh My Bins.";

// Use the caller's authenticated client throughout. The database's existing
// owner policy and moderation trigger are authoritative, including for admins.
export async function saveBinLocation(
  client: SupabaseClient<Database>,
  userId: string,
  input: LocationChange,
) {
  const { data, error } = await client.auth.getUser();
  if (error || data.user?.id !== userId || !data.user.email_confirmed_at) {
    throw new Error("Sign in with a verified email to edit a location.");
  }
  const legal = client as unknown as {
    rpc(name: "onlybins_my_legal_status"): PromiseLike<{ data: unknown; error: unknown }>;
  };
  const status = await legal.rpc("onlybins_my_legal_status");
  if (status.error || !hasCurrentAgreement(status.data)) {
    throw new Error("Please confirm your agreement to the current Terms in My OnlyBins.");
  }

  const { id, city, country, updatedAt } = input;
  const existing = await client
    .from("bins")
    .select("city, country, moderation_status")
    .eq("id", id)
    .eq("owner_id", userId)
    .eq("updated_at", updatedAt)
    .maybeSingle();
  if (existing.error) throw new Error("We couldn’t check this bin. Try again.");
  if (!existing.data || !canEditLocation(existing.data.moderation_status)) throw new Error(changed);
  // Even a no-op UPDATE sends an approved bin back through moderation.
  if (sameLocation(existing.data, input)) throw new Error("This location is already saved.");

  const result = await client
    .from("bins")
    .update({ city, country })
    .eq("id", id)
    .eq("owner_id", userId)
    .eq("updated_at", updatedAt)
    .eq("moderation_status", existing.data.moderation_status)
    .select("id, city, country, moderation_status, updated_at")
    .maybeSingle();
  if (result.error)
    throw new Error("We couldn’t save the location. Refresh My Bins and try again.");
  if (!result.data) throw new Error(changed);
  return result.data;
}
