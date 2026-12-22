import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

export const getPublicDiscovery = createServerFn({ method: "GET" })
  .validator(z.object({ seed: z.string().uuid() }).strict().optional())
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { publicBinsClient, readPublicDiscovery } = await import("./public-bins.server");
    const client = publicBinsClient(
      process.env["SUPABASE_URL"],
      process.env["SUPABASE_PUBLISHABLE_KEY"],
    );
    return readPublicDiscovery(client, data?.seed);
  });
