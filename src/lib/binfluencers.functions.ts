import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getBinfluencers = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    z
      .object({
        period: z.enum(["weekly", "monthly", "yearly", "all"]),
        sort: z.enum(["loves", "bins", "shared", "lover"]),
      })
      .strict()
      .parse(input),
  )
  .handler(async ({ data }) => {
    try {
      const { publicRankings } = await import("./public-rankings.server");
      return await publicRankings().binfluencers(data.period, data.sort);
    } catch {
      throw new Error("Could not load Binfluencers. Please try again.");
    }
  });
