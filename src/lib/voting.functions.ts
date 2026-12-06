import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { rankDiscoverBins } from "@/lib/voting";
import type { Tables } from "@/integrations/supabase/types";

const PAGE_SIZE = 100;
const QUEUE_SIZE = 40;

export const getVotingQueue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ seed: z.string().uuid() }).strict().optional().parse(input),
  )
  .handler(async ({ context, data }) => {
    const eligible: Tables<"bins">[] = [];
    let cursor: string | undefined;

    // The legacy queue RPC limits results to the newest 40 bins. Page through
    // the same eligibility rules with the signed-in client's RLS still applied.
    for (;;) {
      const query = context.supabase
        .from("bins")
        .select("*, viewer_votes:votes!votes_bin_id_fkey()")
        .eq("moderation_status", "approved")
        .eq("viewer_votes.voter_id", context.userId)
        .is("viewer_votes", null)
        .order("id")
        .limit(PAGE_SIZE);
      if (cursor) query.gt("id", cursor);
      const { data: page, error } = await query;
      if (error) throw new Error(error.message);

      eligible.push(...page);
      if (!page.length) break;
      cursor = page.at(-1)?.id;
    }

    // Older installed clients call this endpoint without a payload.
    const seed = data?.seed ?? context.userId;
    const bins = (await rankDiscoverBins(eligible, seed)).slice(0, QUEUE_SIZE);
    if (!bins.length) return [];
    const people = await context.supabase
      .from("profiles")
      .select("id, username")
      .in("id", [...new Set(bins.map((b) => b.owner_id))]);
    if (people.error) throw new Error(people.error.message);
    const names = new Map((people.data ?? []).map((p) => [p.id, p.username]));
    return bins.map((b) => ({
      ...b,
      imageUrl: `/api/public/bin-photo/${encodeURIComponent(b.id)}`,
      username: names.get(b.owner_id),
    }));
  });

export const submitVote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ binId: z.string().uuid(), decision: z.enum(["love", "pass"]) })
      .strict()
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("votes")
      .insert({ bin_id: data.binId, decision: data.decision, voter_id: context.userId });
    // A retry after a lost response (or another tab) must not change the first decision.
    if (error?.code === "23505") return { status: "already-voted" as const };
    if (error)
      throw new Error(
        error.code === "42501"
          ? "This bin is no longer available for voting. Refresh Discover to continue."
          : "Your vote could not be saved. Please try again.",
      );
    return { status: "saved" as const };
  });
