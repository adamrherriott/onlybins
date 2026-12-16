import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const getAdminUserRankings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(
    z
      .object({
        period: z.enum(["weekly", "monthly", "yearly", "all"]),
        sort: z.enum(["lover", "bins", "shared", "loves"]),
        full: z.boolean(),
      })
      .strict(),
  )
  .handler(async ({ context, data }) => {
    const role = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (role.error || !role.data)
      throw new Error("Administrator access required.");
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { readBinfluencers } = await import("./binfluencers.server");
    const rows = await readBinfluencers(
      supabaseAdmin,
      data.period,
      data.sort,
      new Date(),
      {
        limit: data.full ? Infinity : 5,
        allAccounts: data.full,
        allVotesCast: data.sort === "shared",
      },
    );
    return rows.map(
      ({
        username,
        rank,
        score,
        binCount,
        loveCount,
        votedLoveCount,
        votedPassCount,
        dateCount,
      }) => ({
        username,
        rank,
        score,
        binCount,
        loveCount,
        votes: votedLoveCount + votedPassCount + dateCount,
      }),
    );
  });

export const getAdminWeeklyBinfluencer = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ completed: z.boolean() }).strict())
  .handler(async ({ context, data }) => {
    const role = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (role.error || !role.data)
      throw new Error("Administrator access required.");
    const { supabaseAdmin } =
      await import("@/integrations/supabase/client.server");
    const { readWeeklyBinfluencer } = await import("./binfluencers.server");
    return readWeeklyBinfluencer(supabaseAdmin, data.completed);
  });
