import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { BinboardPeriod } from "./binboard";
import type { BinfluencersSort } from "./binfluencers";
import { readBinfluencers } from "./binfluencers.server";

// Shared by the Worker and the test-only function. Return public fields only.
export function rankingQueries(client: SupabaseClient<Database>) {
  return {
    async binboard(period: BinboardPeriod) {
      const result = await client.rpc("binboard_loves", { _period: period });
      if (result.error) throw new Error("Could not load the Binboard. Please try again.");
      return (result.data ?? []).map((bin) => ({
        id: bin.bin_id,
        rank: Number(bin.rank),
        title: bin.title,
        city: bin.city,
        country: bin.country,
        loveCount: Number(bin.love_count),
        imageUrl: `/api/public/bin-photo/${encodeURIComponent(bin.bin_id)}?size=thumbnail`,
      }));
    },

    binfluencers(period: BinboardPeriod, sort: BinfluencersSort) {
      return readBinfluencers(client, period, sort);
    },

    // Both entry points check approval before requesting the count.
    async loveCount(id: string) {
      const { count, error } = await client
        .from("votes")
        .select("bin_id", { count: "exact", head: true })
        .eq("bin_id", id)
        .eq("decision", "love");
      if (error) throw new Error("Could not load the bin’s Love count. Please try again.");
      return count ?? 0;
    },
  };
}
