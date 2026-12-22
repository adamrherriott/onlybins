import "@tanstack/react-start/server-only";
import { submitIndexNow } from "./indexnow.server";
import { processIndexNowQueue } from "./indexnow-queue.server";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function runIndexNowJob(requestUrl: string) {
  if (
    import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" ||
    process.env["ONLYBINS_INDEXNOW_ENABLED"] !== "1" ||
    process.env["SUPABASE_URL"] !== "https://hzlfivmhavnaglxtnzcp.supabase.co" ||
    !/^[a-zA-Z0-9-]{8,128}$/.test(process.env["ONLYBINS_INDEXNOW_KEY"] ?? "") ||
    new URL(requestUrl).origin !== "https://onlybins.app"
  )
    return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const client = supabaseAdmin as unknown as SupabaseClient;
  // Two bounded RPCs (4s each) and at most one HTTP request (5s).
  // Also cap the entire batch so earlier delays leave less time for settlement.
  const deadline = Date.now() + 13000;
  const remaining = (limit: number) => {
    const left = deadline - Date.now();
    if (left <= 0) throw new Error("IndexNow time budget exhausted");
    return Math.min(left, limit);
  };
  const rpcSignal = () => AbortSignal.timeout(remaining(4000));
  const result = await processIndexNowQueue(
    {
      async batch() {
        const { data, error } = await client
          .rpc("onlybins_indexnow_claim")
          .abortSignal(rpcSignal());
        if (error || !Array.isArray(data)) throw new Error("IndexNow queue read failed");
        return data;
      },
      async finish(entries, outcome) {
        const { error } = await client
          .rpc("onlybins_indexnow_settle", {
            p_entries: entries,
            p_outcome: outcome,
          })
          .abortSignal(rpcSignal());
        if (error) throw new Error("IndexNow queue acknowledgement failed");
      },
    },
    requestUrl,
    (ids, url) => submitIndexNow(ids, url, fetch, remaining(5000)),
  );
  if (result.processed > 0 && !["200", "202"].includes(result.status)) {
    console.warn("IndexNow retry scheduled", { outcome: result.status, urls: result.processed });
  }
}
