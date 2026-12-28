import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

export const Route = createFileRoute("/api/public/bin-photo/$id")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
        if (!z.string().uuid().safeParse(params.id).success)
          return new Response(null, { status: 404, headers });
        try {
          const { publicBinsClient, readApprovedPhoto } = await import("@/lib/public-bins.server");
          const client = publicBinsClient(
            process.env["SUPABASE_URL"],
            process.env["SUPABASE_PUBLISHABLE_KEY"],
          );
          const bin = await readApprovedPhoto(client, params.id);
          if (!bin) return new Response(null, { status: 404, headers });
          // Synthetic stress fixtures reference existing preview photos without sharing storage paths.
          if (
            import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" &&
            process.env["SUPABASE_URL"] === "https://kblmoatoltkyqwkbhryp.supabase.co" &&
            /^f17e0000-0000-4000-8000-/.test(params.id)
          ) {
            const source = /^stress-fixtures\/([0-9a-f-]{36})\/[0-9a-f-]{36}$/.exec(
              bin.image_path,
            )?.[1];
            if (
              source &&
              z.string().uuid().safeParse(source).success &&
              !source.startsWith("f17e0000-")
            ) {
              return new Response(null, {
                status: 302,
                headers: {
                  ...headers,
                  Location: "/api/public/bin-photo/" + source + new URL(request.url).search,
                },
              });
            }
          }
          if (
            import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" &&
            /^babe1111-0000-4000-8000-00000000000[123]$/.test(params.id)
          ) {
            const assets = import.meta.glob<string>("/src/assets/*-bin.jpg", {
              eager: true,
              import: "default",
            });
            const path = "/src/assets/" + bin.city.toLowerCase() + "-bin.jpg";
            const image = assets[path];
            if (image)
              return new Response(null, { status: 302, headers: { ...headers, Location: image } });
          }
          const { readPublicBinPhoto } = await import("@/lib/public-media.server");
          const thumbnail = new URL(request.url).searchParams.get("size") === "thumbnail";
          const photo = await readPublicBinPhoto(client, bin.image_path, thumbnail);
          if (!photo) return new Response(null, { status: 404, headers });
          // Recheck visibility and identity after fetching the object.
          const current = await readApprovedPhoto(client, params.id);
          if (current?.image_path !== bin.image_path) {
            if (photo.body instanceof ReadableStream) await photo.body.cancel();
            return new Response(null, { status: 404, headers });
          }
          const responseHeaders = new Headers(headers);
          responseHeaders.set("Content-Type", photo.contentType);
          if (photo.etag) {
            // Revalidate with OnlyBins on each reuse so moderation always takes effect.
            responseHeaders.set("Cache-Control", "private, no-cache, must-revalidate");
            responseHeaders.set("ETag", photo.etag);
            const validators = request.headers
              .get("If-None-Match")
              ?.split(",")
              .map((tag) => tag.trim().replace(/^W\//, ""));
            if (validators?.includes(photo.etag) || validators?.includes("*")) {
              if (photo.body instanceof ReadableStream) await photo.body.cancel();
              return new Response(null, { status: 304, headers: responseHeaders });
            }
          }
          return new Response(photo.body, { headers: responseHeaders });
        } catch {
          return new Response(null, { status: 503, headers });
        }
      },
    },
  },
});
