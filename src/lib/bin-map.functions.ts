import { z } from "zod";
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

// These read-only endpoints never accept a database, credentials or a filter from the browser.
export const getPublicPreviewMap = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "no-store");
  const { previewClient, readMapBins } = await import("./bin-map.server");
  return readMapBins(previewClient());
});

export const getPublicPreviewBin = createServerFn({ method: "GET" })
  .validator(z.string().uuid())
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { previewClient, readPreviewBin } = await import("./bin-map.server");
    return readPreviewBin(previewClient(), data);
  });
