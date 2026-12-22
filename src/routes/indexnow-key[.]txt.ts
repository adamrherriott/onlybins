import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/indexnow-key.txt")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const key = process.env["ONLYBINS_INDEXNOW_KEY"] ?? "";
        const headers = {
          "Cache-Control": "no-store",
          "Content-Type": "text/plain; charset=utf-8",
          "X-Robots-Tag": "noindex",
        };
        if (
          import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" ||
          new URL(request.url).origin !== "https://onlybins.app" ||
          process.env["SUPABASE_URL"] !== "https://hzlfivmhavnaglxtnzcp.supabase.co" ||
          !/^[a-zA-Z0-9-]{8,128}$/.test(key)
        )
          return new Response(null, { status: 404, headers });
        return new Response(key, { headers });
      },
    },
  },
});
