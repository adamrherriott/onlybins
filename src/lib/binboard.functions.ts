import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getBinboard = createServerFn({ method: "GET" })
  .validator((input: unknown) =>
    z
      .object({ period: z.enum(["weekly", "monthly", "yearly", "all"]) })
      .strict()
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { publicRankings } = await import("./public-rankings.server");
    return publicRankings().binboard(data.period);
  });
