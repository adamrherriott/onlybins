import { beforeEach, describe, expect, it, vi } from "vitest";
import { uploadBin } from "@/lib/bin-media.functions";

const media = vi.hoisted(() => ({ mirrorBinPhoto: vi.fn(), removeBinPhotoMirror: vi.fn() }));
vi.mock("@/lib/public-media.server", () => media);
vi.mock("@/integrations/supabase/voting-auth", () => ({ attachVotingAuth: {} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    middleware() {
      return this;
    },
    validator() {
      return this;
    },
    handler: (fn: unknown) => fn,
  }),
}));

function upload() {
  const data = new FormData();
  data.set("title", "Wheelie nice");
  data.set("city", "Bath");
  data.set("country", "UK");
  data.set("category", "recycling");
  data.set("cropped", "1");
  const webp = new Uint8Array(30);
  webp.set(new TextEncoder().encode("RIFF"));
  webp[4] = 22;
  webp.set(new TextEncoder().encode("WEBPVP8X"), 8);
  webp[16] = 10;
  webp.set([223, 1, 0, 87, 2, 0], 24);
  data.set("photo", new File([webp], "bin.webp", { type: "image/webp" }));
  Object.assign(data.get("photo")!, { arrayBuffer: async () => webp.buffer });
  const storage = { upload: vi.fn().mockResolvedValue({}), remove: vi.fn() };
  const insert = vi.fn().mockResolvedValue({ error: null, status: 201 });
  const supabase = { storage: { from: () => storage }, from: () => ({ insert }) };
  const context = { userId: "test-user", supabase };
  const run = () =>
    (uploadBin as unknown as (input: object) => Promise<unknown>)({ data, context });
  return { insert, storage, run };
}

describe("uploads through a schema transition", () => {
  beforeEach(() => vi.resetAllMocks());
  it.each(["PGRST204", "42703"])("retries only the insert for %s", async (code) => {
    const { insert, storage, run } = upload();
    insert.mockResolvedValueOnce({
      error: { code, message: "Unknown image_width column" },
      status: 400,
    });
    await expect(run()).resolves.toEqual({ saved: true });
    expect(storage.upload).toHaveBeenCalledTimes(1);
    expect(media.mirrorBinPhoto).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledTimes(2);
    const row = insert.mock.calls[1]![0];
    expect(row).toMatchObject({ owner_id: "test-user", title: "Wheelie nice", caption: null });
    expect(row.image_path).toMatch(/^test-user\/.+-crop\.webp$/);
    expect(row).not.toHaveProperty("image_width");
    expect(row).not.toHaveProperty("image_height");
    expect(insert.mock.calls[0]![0]).toEqual({ ...row, image_width: 480, image_height: 600 });
    expect(storage.remove).not.toHaveBeenCalled();
  });
  it.each([0, 408, 503])("keeps possibly committed uploads intact on %s", async (status) => {
    const { insert, storage, run } = upload();
    insert.mockResolvedValue({ status, error: { code: "", message: "Connection lost" } });
    await expect(run()).rejects.toThrow("Connection lost");
    expect(insert).toHaveBeenCalledTimes(1);
    expect(media.removeBinPhotoMirror).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
  });
  it("cleans both stores on a definite permission denial", async () => {
    const { insert, storage, run } = upload();
    insert.mockResolvedValue({ status: 403, error: { code: "42501", message: "Denied" } });
    await expect(run()).rejects.toThrow("Denied");
    expect(insert).toHaveBeenCalledTimes(1);
    const path = insert.mock.calls[0]![0].image_path;
    expect(storage.remove).toHaveBeenCalledWith([path]);
    expect(media.removeBinPhotoMirror).toHaveBeenCalledWith(path);
  });
  it("does not remove an existing mirror when a conditional write fails", async () => {
    const { insert, storage, run } = upload();
    media.mirrorBinPhoto.mockRejectedValue(new Error("Conflict"));
    await expect(run()).rejects.toThrow("Could not store");
    expect(insert).not.toHaveBeenCalled();
    expect(storage.remove).toHaveBeenCalledTimes(1);
    expect(media.removeBinPhotoMirror).not.toHaveBeenCalled();
  });
});
