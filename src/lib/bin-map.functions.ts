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
  return readMapBins(previewClient(), false);
});

// Read the selected photo's public credit on demand. The preview client
// independently checks that this is an isolated build.
export const getMapBin = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().uuid(), preview: z.boolean() }).strict())
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { previewClient, readMapBin } = await import("./bin-map.server");
    const { publicBinsClient } = await import("./public-bins.server");
    const client = data.preview
      ? previewClient()
      : publicBinsClient(process.env["SUPABASE_URL"], process.env["SUPABASE_PUBLISHABLE_KEY"]);
    return readMapBin(client, data.id);
  });
