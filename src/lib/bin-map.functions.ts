import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

export const getMapBins = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const { publicBinsClient } = await import("./public-bins.server");
  const { readMapBins } = await import("./bin-map.server");
  const client = publicBinsClient(
    process.env["SUPABASE_URL"],
    process.env["SUPABASE_PUBLISHABLE_KEY"],
  );
  return readMapBins(client);
});
