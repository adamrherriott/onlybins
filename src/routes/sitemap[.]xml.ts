import { buildCollections, collectionIndexable, collectionPath } from "@/lib/bin-collections";
import { createFileRoute } from "@tanstack/react-router";
import { buildSitemap } from "@/lib/sitemap";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { publicBinsClient, readSitemapBins } = await import("@/lib/public-bins.server");
          const client = publicBinsClient(
            process.env["SUPABASE_URL"],
            process.env["SUPABASE_PUBLISHABLE_KEY"],
          );
          const { readMapBins } = await import("@/lib/bin-map.server");
          const [bins, mapBins] = await Promise.all([readSitemapBins(client), readMapBins(client, false)]);
          const paths = buildCollections(mapBins).filter(collectionIndexable).map(collectionPath);
          return new Response(buildSitemap(bins, paths), {
            headers: {
              "Content-Type": "application/xml; charset=utf-8",
              "Cache-Control": "public, max-age=0, s-maxage=300",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } catch {
          // Never cache an incomplete sitemap as a successful response.
          return new Response("Sitemap temporarily unavailable.", {
            status: 503,
            headers: { "Cache-Control": "no-store", "Retry-After": "300" },
          });
        }
      },
    },
  },
});
