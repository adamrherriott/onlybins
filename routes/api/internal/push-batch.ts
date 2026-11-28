import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

export const Route = createFileRoute("/api/internal/push-batch")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env["PUSH_BATCH_SECRET"];
        const authorization = request.headers.get("Authorization") ?? "";
        const supplied = Buffer.from(authorization);
        const required = Buffer.from(`Bearer ${expected ?? ""}`);
        const headers = { "Cache-Control": "no-store" };
        if (
          !expected ||
          supplied.length !== required.length ||
          !timingSafeEqual(supplied, required)
        ) {
          return new Response(null, { status: 401, headers });
        }

        try {
          const { runPushBatch } = await import("@/lib/push.server");
          await runPushBatch();
          return new Response(null, { status: 204, headers });
        } catch (error) {
          console.error("Push batch failed", error);
          return new Response(null, { status: 503, headers });
        }
      },
    },
  },
});
