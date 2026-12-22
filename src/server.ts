import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { searchResponseHeaders } from "./lib/seo";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      if (
        import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" &&
        process.env["SUPABASE_URL"] !== "https://kblmoatoltkyqwkbhryp.supabase.co"
      ) {
        return new Response("OnlyBins Testing is unavailable.", { status: 503 });
      }
      if (
        import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" &&
        new URL(request.url).pathname === "/__preview_revision"
      ) {
        return new Response(import.meta.env["VITE_ONLYBINS_PREVIEW_REVISION"] || "", {
          headers: {
            "Cache-Control": "no-store",
            "X-Robots-Tag": "noindex",
            "Content-Type": "text/plain",
          },
        });
      }
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      if (
        request.method === "POST" &&
        response.status === 204 &&
        new URL(request.url).pathname === "/api/internal/push-batch" &&
        process.env["ONLYBINS_INDEXNOW_ENABLED"] === "1"
      ) {
        try {
          const worker = ctx as { waitUntil: (task: Promise<unknown>) => void };
          worker.waitUntil(
            import("./lib/indexnow-job.server")
              .then((m) => m.runIndexNowJob(request.url))
              .catch(() => console.error("IndexNow failed, queue retained")),
          );
        } catch {
          console.error("IndexNow scheduling unavailable");
        }
      }
      const normalized = await normalizeCatastrophicSsrResponse(response);
      if (
        normalized.status === 200 &&
        /^\/bin\/[^/]+\/?$/.test(new URL(request.url).pathname) &&
        normalized.headers.get("X-OnlyBins-Unavailable") === "1"
      ) {
        const headers = new Headers(normalized.headers);
        headers.delete("X-OnlyBins-Unavailable");
        headers.set("Cache-Control", "private, no-store");
        return searchResponseHeaders(
          request.url,
          new Response(normalized.body, { status: 404, headers }),
        );
      }
      return searchResponseHeaders(request.url, normalized);
    } catch (error) {
      console.error(error);
      return searchResponseHeaders(
        request.url,
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
