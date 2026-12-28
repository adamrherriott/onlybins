import { afterEach, beforeEach, expect, it, vi } from "vitest";
import server from "@/server";

const app = vi.hoisted(() => ({ fetch: vi.fn(), job: vi.fn() }));
vi.mock("@tanstack/react-start/server-entry", () => ({ default: { fetch: app.fetch } }));
vi.mock("@/lib/indexnow-job.server", () => ({ runIndexNowJob: app.job }));
vi.mock("@/lib/error-capture", () => ({ consumeLastCapturedError: vi.fn() }));

const url = "https://onlybins.app/api/internal/push-batch";
const waitUntil = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", "false");
  vi.stubEnv("ONLYBINS_INDEXNOW_ENABLED", "1");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("returns push success while the SEO job is pending and contains its failure", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  let reject!: (error: Error) => void;
  app.job.mockImplementation(
    () =>
      new Promise((_, fail) => {
        reject = fail;
      }),
  );
  app.fetch.mockResolvedValue(new Response(null, { status: 204 }));
  const response = await server.fetch(new Request(url, { method: "POST" }), {}, { waitUntil });
  expect(response.status).toBe(204);
  expect(waitUntil).toHaveBeenCalledOnce();
  await vi.waitFor(() => expect(app.job).toHaveBeenCalledWith(url));
  reject(new Error("Timeout"));
  await waitUntil.mock.calls[0]![0];
  expect(log).toHaveBeenCalledWith("IndexNow failed, queue retained");
});

it.each([
  [401, "POST", url],
  [503, "POST", url],
  [204, "GET", url],
  [204, "POST", "https://onlybins.app/other"],
] as const)("skips background work for %s %s %s", async (status, method, path) => {
  app.fetch.mockResolvedValue(new Response(null, { status }));
  const response = await server.fetch(new Request(path, { method }), {}, { waitUntil });
  expect(response.status).toBe(status);
  expect(waitUntil).not.toHaveBeenCalled();
  expect(app.job).not.toHaveBeenCalled();
});
