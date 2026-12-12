import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { publicBinsClient } from "./public-bins.server";
import { rankingQueries } from "./ranking-queries.server";

type Rankings = ReturnType<typeof rankingQueries>;

export function publicRankings(): Rankings {
  if (
    import.meta.env.VITE_ONLYBINS_ISOLATED_TEST !== "true" ||
    process.env["SUPABASE_SERVICE_ROLE_KEY"]
  ) {
    return rankingQueries(supabaseAdmin);
  }

  // A preview Worker without a service key can request only public aggregates,
  // and only from the test project. Never fall back to the live database.
  const url = process.env["SUPABASE_URL"];
  if (url !== "https://kblmoatoltkyqwkbhryp.supabase.co")
    throw new Error("OnlyBins Testing is unavailable.");
  const client = publicBinsClient(url, process.env["SUPABASE_PUBLISHABLE_KEY"]);
  async function request<T>(body: Record<string, string>): Promise<T> {
    const { data, error } = await client.functions.invoke<T>("preview-public-rankings", { body });
    if (error || data == null)
      throw new Error("Could not load the test rankings. Please try again.");
    return data;
  }
  return {
    binboard: (period) => request({ view: "binboard", period }),
    binfluencers: (period, sort) => request({ view: "binfluencers", period, sort }),
    loveCount: (id) => request({ view: "loveCount", id }),
  };
}
