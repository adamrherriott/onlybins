import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { avatarPathForUser } from "@/lib/avatars";

export const Route = createFileRoute("/api/public/avatar/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
        const missing = () => new Response(null, { status: 404, headers });
        if (!z.string().uuid().safeParse(params.id).success) return missing();
        try {
          const { publicBinsClient } = await import("@/lib/public-bins.server");
          const { readPublicAvatar } = await import("@/lib/public-media.server");
          const client = publicBinsClient(
            process.env["SUPABASE_URL"],
            process.env["SUPABASE_PUBLISHABLE_KEY"],
          );
          const readPath = async () => {
            // Anonymous profile RLS determines whether the avatar is public.
            const { data, error } = await client
              .from("profiles")
              .select("avatar_url")
              .eq("id", params.id)
              .maybeSingle();
            if (error) throw error;
            return avatarPathForUser(data?.avatar_url, params.id);
          };
          const path = await readPath();
          if (!path) return missing();
          const photo = await readPublicAvatar(client, path);
          if (!photo) return missing();
          if ((await readPath()) !== path) {
            if (photo.body instanceof ReadableStream) await photo.body.cancel();
            return missing();
          }
          return new Response(photo.body, {
            headers: { ...headers, "Content-Type": photo.contentType },
          });
        } catch {
          return new Response(null, { status: 503, headers });
        }
      },
    },
  },
});
