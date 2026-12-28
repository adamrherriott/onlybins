import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

const receipt = z.object({ token: z.string().uuid(), displayed: z.boolean() }).strict();

export const Route = createFileRoute("/api/public/push-receipt")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const headers = { "Cache-Control": "no-store" };
        const reply = (status: number) => new Response(null, { status, headers });
        try {
          if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json")
            return reply(415);
          const text = await request.text();
          if (text.length > 256) return reply(400);
          const parsed = receipt.safeParse(JSON.parse(text));
          if (!parsed.success) return reply(400);
          const url = process.env["SUPABASE_URL"];
          if (
            import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" &&
            url !== "https://kblmoatoltkyqwkbhryp.supabase.co"
          )
            return reply(503);
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await (supabaseAdmin as unknown as SupabaseClient).rpc(
            "onlybins_admin_push_receipt",
            parsed.data,
          );
          return reply(error ? 503 : 204);
        } catch {
          return reply(400);
        }
      },
    },
  },
});
