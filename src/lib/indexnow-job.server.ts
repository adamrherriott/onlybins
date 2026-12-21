import "@tanstack/react-start/server-only";
import { processIndexNowQueue } from "./indexnow-queue.server";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function runIndexNowJob(requestUrl: string) {
  if (
    import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" ||
    process.env["ONLYBINS_INDEXNOW_ENABLED"] !== "1" ||
    process.env["SUPABASE_URL"] !== "https://hzlfivmhavnaglxtnzcp.supabase.co" ||
    new URL(requestUrl).origin !== "https://onlybins.app"
  ) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const client = supabaseAdmin as unknown as SupabaseClient;
  await processIndexNowQueue({
    async batch() {
      const { data, error } = await client.rpc("onlybins_indexnow_batch");
      if (error || !Array.isArray(data)) throw new Error("IndexNow queue read failed");
      return data;
    },
    async finish(entry, accepted) {
      const { error } = await client.rpc("onlybins_indexnow_finish", {
        p_bin: entry.bin_id, p_revision: entry.revision, p_accepted: accepted,
      });
      if (error) throw new Error("IndexNow queue acknowledgement failed");
    },
  }, requestUrl);
}
