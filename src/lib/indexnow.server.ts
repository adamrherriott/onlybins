import { PUBLIC_APP_URL, publicBinUrl } from "./bin-sharing";

const productionDatabase = "https://hzlfivmhavnaglxtnzcp.supabase.co";
const endpoint = "https://api.indexnow.org/indexnow";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Only callers that have independently verified a public visibility change
// may pass IDs here. Never expose this helper as a public submission endpoint.
export async function submitIndexNow(
  ids: readonly string[],
  requestUrl: string,
  send: typeof fetch = fetch,
  timeoutMs = 5000,
): Promise<string> {
  const key = process.env["ONLYBINS_INDEXNOW_KEY"] ?? "";
  if (
    import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" ||
    process.env["ONLYBINS_INDEXNOW_ENABLED"] !== "1" ||
    process.env["SUPABASE_URL"] !== productionDatabase ||
    new URL(requestUrl).origin !== PUBLIC_APP_URL ||
    !/^[a-zA-Z0-9-]{8,128}$/.test(key)
  )
    return "disabled";
  const urls = [...new Set(ids.filter((id) => uuid.test(id)))].map(publicBinUrl);
  if (!urls.length) return "empty";
  if (urls.length > 10000) return "other";
  try {
    const response = await send(endpoint, {
      method: "POST",
      redirect: "error",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(PUBLIC_APP_URL).hostname,
        key,
        keyLocation: `${PUBLIC_APP_URL}/indexnow-key.txt`,
        urlList: urls,
      }),
      signal: AbortSignal.timeout(Math.min(5000, timeoutMs)),
    });
    void response.body?.cancel().catch(() => {});
    if ([200, 202, 400, 403, 422, 429].includes(response.status)) return String(response.status);
    return response.status >= 500 ? "5xx" : "other";
  } catch (error) {
    return error instanceof Error && error.name === "TimeoutError" ? "timeout" : "network";
  }
}
