import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { LovedBin } from "@/lib/love-book";

const PAGE_SIZE = 500;

// Only the authenticated viewer's ordinary Love votes are returned.
// The inner join and explicit moderation filter also apply to admin accounts.
export const getLoveBook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<LovedBin[]> => {
    setResponseHeader("Cache-Control", "private, no-store");
    const bins: LovedBin[] = [];
    let cursor: string | undefined;
    for (;;) {
      const query = context.supabase
        .from("votes")
        .select("id, created_at, bins!votes_bin_id_fkey!inner(id, title, city, country, category)")
        .eq("voter_id", context.userId)
        .eq("decision", "love")
        .eq("bins.moderation_status", "approved")
        .order("id")
        .limit(PAGE_SIZE);
      if (cursor) query.gt("id", cursor);
      const { data, error } = await query;
      if (error) throw new Error("Your loved bins could not be loaded. Please try again.");
      if (!data?.length) break;
      for (const row of data) {
        const bin = row.bins;
        if (bin) bins.push({ ...bin, lovedAt: row.created_at });
      }
      if (data.length < PAGE_SIZE) break;
      cursor = data.at(-1)?.id;
      if (!cursor) break;
    }
    return bins;
  });
