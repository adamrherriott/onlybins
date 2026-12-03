// Owned test-build client. The Lovable-generated production client is unchanged.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { brokeredPreviewStorage } from "@/integrations/supabase/previewAuthStorage";

const url = "https://kblmoatoltkyqwkbhryp.supabase.co";
const publicKey = "sb_publishable_t5T1lWRHiWGhbA1Kw_yxcg_dTRei0Lj";
if (
  typeof window !== "undefined" &&
  ["onlybins.app", "www.onlybins.app"].includes(window.location.hostname)
) {
  throw new Error(
    "An isolated test build cannot run on the live OnlyBins domain.",
  );
}
export const supabase = createClient<Database>(url, publicKey, {
  auth: {
    storage: brokeredPreviewStorage(),
    persistSession: true,
    autoRefreshToken: true,
  },
});
