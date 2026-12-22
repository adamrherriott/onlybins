import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/api/public/bin-photo.$id";
import { removeBinPhotoMirror } from "@/lib/public-media.server";
import { readApprovedBin } from "@/lib/public-bins.server";

const mocks = vi.hoisted(() => ({
  download: vi.fn(),
  bucket: { get: vi.fn(), delete: vi.fn(), head: vi.fn() },
  query: {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
  },
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => ({ runtime: { cloudflare: { env: { ONLYBINS_MEDIA: mocks.bucket } } } }),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: () => mocks.query,
    storage: { from: () => ({ download: mocks.download }) },
  }),
}));

const id = "1c2d66d1-14d3-45f7-abee-f39b209547ce";
const original = { image_path: "test/photo.webp", city: "Bath" };
const { query, bucket, download } = mocks;
function request(tag?: string) {
  const route = Route as unknown as {
    server: { handlers: { GET: (input: object) => Promise<Response> } };
  };
  return route.server.handlers.GET({
    params: { id },
    request: new Request("https://preview.example/photo?size=thumbnail", {
      headers: tag ? { "If-None-Match": tag } : {},
    }),
  });
}

describe("photo approval and storage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SUPABASE_URL", "https://preview.example");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test");
    vi.stubEnv("ONLYBINS_R2_READS", "1");
    query.maybeSingle.mockResolvedValue({ data: original, error: null });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("checks approval before storage even on a conditional request", async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: null });
    expect((await request("*")).status).toBe(404);
    expect(query.select).toHaveBeenCalledWith("image_path, city");
    expect(query.eq).toHaveBeenCalledWith("moderation_status", "approved");
    expect(bucket.get).not.toHaveBeenCalled();
    expect(download).not.toHaveBeenCalled();
  });

  it.each([null, { image_path: "replacement.webp" }])(
    "cancels the body before a stale cache hit when approval or path changes",
    async (current) => {
      const cancel = vi.fn();
      query.maybeSingle.mockResolvedValueOnce({ data: original }).mockResolvedValueOnce({
        data: current,
      });
      bucket.get.mockResolvedValueOnce({
        body: new ReadableStream({ cancel }),
        httpMetadata: { contentType: "image/jpeg" },
        httpEtag: '"old"',
      });
      const response = await request('"old"');
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.has("etag")).toBe(false);
      expect(cancel).toHaveBeenCalledOnce();
    },
  );

  it("can revalidate unchanged approval when the thumbnail read fails", async () => {
    bucket.get.mockRejectedValueOnce(new Error("Busy")).mockResolvedValueOnce({
      body: new ReadableStream(),
      httpMetadata: { contentType: "image/webp" },
      httpEtag: '"full"',
    });
    const response = await request('W/"full"');
    expect(response.status).toBe(304);
    expect(query.maybeSingle).toHaveBeenCalledTimes(2);
    expect(response.headers.get("cache-control")).toContain("must-revalidate");
    expect(bucket.get.mock.calls).toEqual([
      ["bin-thumbnails/test/photo.webp"],
      ["bin-images/test/photo.webp"],
    ]);
  });

  it("distinguishes absence from an outage and refuses non-photo storage responses", async () => {
    bucket.get.mockResolvedValue(null);
    download.mockResolvedValueOnce({ error: { statusCode: "404" } });
    expect((await request()).status).toBe(404);
    download.mockResolvedValueOnce({ error: { statusCode: "503" } });
    expect((await request()).status).toBe(503);
    download.mockResolvedValueOnce({ data: new Blob(["bad"], { type: "text/html" }) });
    expect((await request()).status).toBe(503);
    bucket.get.mockRejectedValueOnce(new Error("Busy"));
    download.mockResolvedValueOnce({ error: { statusCode: "404" } });
    expect((await request()).status).toBe(503);
    vi.stubEnv("ONLYBINS_R2_READS", "0");
    download.mockResolvedValueOnce({ data: new Blob(["ok"], { type: "image/jpeg" }) });
    const response = await request();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
  });

  it("cleans up both sizes and checks the result", async () => {
    bucket.head.mockResolvedValue(null);
    await removeBinPhotoMirror(original.image_path);
    expect(bucket.delete.mock.calls).toEqual([
      ["bin-images/test/photo.webp"],
      ["bin-thumbnails/test/photo.webp"],
    ]);
    expect(bucket.head.mock.calls).toEqual(bucket.delete.mock.calls);
  });

  it("preserves the approval filter across an old-schema profile retry", async () => {
    const client = { from: () => query } as unknown as Parameters<typeof readApprovedBin>[0];
    const error = { code: "42703", message: "bins.image_height missing" };
    query.maybeSingle.mockResolvedValueOnce({ error });
    await expect(readApprovedBin(client, id)).resolves.toMatchObject({
      image_width: null,
      image_height: null,
    });
    expect(query.eq.mock.calls.filter(([k]) => k === "moderation_status")).toEqual([
      ["moderation_status", "approved"],
      ["moderation_status", "approved"],
    ]);
    query.maybeSingle.mockResolvedValueOnce({ error: { ...error, code: "42501" } });
    await expect(readApprovedBin(client, id)).rejects.toThrow(/load this bin/);
    expect(query.maybeSingle).toHaveBeenCalledTimes(3);
  });
});
