import type { SupabaseClient } from "@supabase/supabase-js";
import { hasCurrentAgreement } from "./account-legal";
import { pinTable, precisePinsEnabled, readPin, writePin } from "./map-pins";
import type { Database } from "@/integrations/supabase/types";
import { canEditLocation, sameLocation, type LocationChange } from "./bin-location";

const changed =
  "This bin has changed or is no longer available. Close the editor and refresh this page.";

type Client = SupabaseClient<Database>;

async function checkEditor(client: Client, userId: string) {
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
}

// The owner endpoint never receives a privileged client, even for an administrator.
export async function saveBinLocation(client: Client, userId: string, input: LocationChange) {
  await checkEditor(client, userId);
  return correctLocation(client, input, { owner: userId });
}

export async function saveAdminBinLocation(client: Client, userId: string, input: LocationChange) {
  await checkEditor(client, userId);
  const role = await client.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (role.error || role.data !== true) throw new Error("Administrator access required.");
  // Hosted test Workers do not have (or need) an admin key. The test-only
  // function receives the caller's JWT and repeats the permission checks.
  if (
    import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" &&
    !process.env["SUPABASE_SERVICE_ROLE_KEY"]
  ) {
    if (process.env["SUPABASE_URL"] !== "https://kblmoatoltkyqwkbhryp.supabase.co")
      throw new Error("OnlyBins Testing is unavailable.");
    const { data, error } = await client.functions.invoke<{ saved: boolean; id?: string }>(
      "preview-correct-bin-location",
      { body: input },
    );
    if (error || data?.saved !== true || data.id !== input.id)
      throw new Error("Couldn’t save this test location. Refresh the list and try again.");
    return { id: data.id };
  }
  // Admins have SELECT, but the bins UPDATE policy is owner-only. Resolve the
  // server client only after checking the caller, and only for this operation.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return correctLocation(supabaseAdmin, input, { admin: true });
}

async function correctLocation(
  client: Client,
  input: LocationChange,
  scope: { owner: string } | { admin: true },
) {
  const { id, city, country, updatedAt } = input;
  const table = pinTable(client);
  const read = (
    precisePinsEnabled
      ? table.select("city, country, moderation_status, pin_longitude, pin_latitude")
      : table.select("city, country, moderation_status")
  ).eq("id", id);
  const existing = await ("owner" in scope ? read.eq("owner_id", scope.owner) : read)
    .eq("updated_at", updatedAt)
    .maybeSingle();
  if (existing.error) throw new Error("We couldn’t check this bin. Try again.");
  if (!existing.data || !canEditLocation(existing.data.moderation_status)) throw new Error(changed);
  // Even a no-op UPDATE sends an approved bin back through moderation.
  const previous = readPin(existing.data);
  if (previous && input.pin === undefined) throw new Error(changed);
  if (sameLocation({ ...existing.data, pin: previous }, input))
    throw new Error("This location is already saved.");

  const write = pinTable(client)
    .update({ city, country, ...writePin(input.pin) })
    .eq("id", id);
  const result = await ("owner" in scope ? write.eq("owner_id", scope.owner) : write)
    .eq("updated_at", updatedAt)
    .eq("moderation_status", existing.data.moderation_status)
    .select("id, city, country, moderation_status, updated_at")
    .maybeSingle();
  if (result.error)
    throw new Error("We couldn’t save the location. Refresh the page and try again.");
  if (!result.data) throw new Error(changed);
  return result.data;
}
