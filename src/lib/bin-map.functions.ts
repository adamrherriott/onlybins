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

// A profile only needs its own approved public location, not the whole globe.
export const getMapBinLocation = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().uuid() }).strict())
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { publicBinsClient } = await import("./public-bins.server");
    const { readMapBins } = await import("./bin-map.server");
    const client = publicBinsClient(
      process.env["SUPABASE_URL"],
      process.env["SUPABASE_PUBLISHABLE_KEY"],
    );
    const [bin] = await readMapBins(client, undefined, undefined, data.id);
    return bin ?? null;
  });

export const getPassportMap = createServerFn({ method: "GET" })
  .validator(z.object({ username: z.string().regex(/^[a-z0-9_]{3,30}$/) }).strict())
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { publicBinsClient } = await import("./public-bins.server");
    const { readMapBins } = await import("./bin-map.server");
    const client = publicBinsClient(
      process.env["SUPABASE_URL"],
      process.env["SUPABASE_PUBLISHABLE_KEY"],
    );
    const { data: owner, error } = await client
      .from("profiles")
      .select("id")
      .eq("username", data.username)
      .maybeSingle();
    if (error) throw new Error("Couldn’t load this passport map.");
    if (!owner) return [];
    return readMapBins(client, undefined, owner.id);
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

export const getCollectionPage = createServerFn({ method: "GET" })
  .validator(
    z.object({
      kind: z.enum(["countries", "cities", "types"]),
      slug: z.string().min(1).max(512),
      page: z.number().int().positive(),
    }),
  )
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const { publicBinsClient } = await import("./public-bins.server");
    const { readMapBins } = await import("./bin-map.server");
    const { buildCollections, collectionIndexable } = await import("./bin-collections");
    const client = publicBinsClient(
      process.env["SUPABASE_URL"],
      process.env["SUPABASE_PUBLISHABLE_KEY"],
    );
    const c = buildCollections(await readMapBins(client, false)).find(
      (c) => c.kind === data.kind && c.slug === data.slug,
    );
    const offset = (data.page - 1) * 24;
    if (!c || offset >= c.bins.length) return null;
    return {
      kind: c.kind,
      slug: c.slug,
      name: c.name,
      country: c.country ?? "",
      page: data.page,
      total: c.bins.length,
      indexable: collectionIndexable(c),
      bins: c.bins
        .slice(offset, offset + 24)
        .map(({ id, title, city, country, category }) => ({ id, title, city, country, category })),
    };
  });
