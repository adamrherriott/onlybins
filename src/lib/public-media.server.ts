import type { SupabaseClient } from "@supabase/supabase-js";
import { getRequest } from "@tanstack/react-start/server";
import type { Database } from "@/integrations/supabase/types";

interface MediaObject {
  body: ReadableStream<Uint8Array>;
  httpEtag: string;
  httpMetadata?: { contentType?: string };
}

interface MediaBucket {
  get(key: string): Promise<MediaObject | null>;
  head(key: string): Promise<unknown | null>;
  put(
    key: string,
    value: ArrayBuffer,
    options: {
      onlyIf: Headers;
      httpMetadata: { contentType: string };
    },
  ): Promise<unknown | null>;
  delete(key: string): Promise<void>;
}

type PublicPhoto = { body: Blob | ReadableStream<Uint8Array>; contentType: string; etag?: string };

function mediaBucket(): MediaBucket | undefined {
  if (process.env["ONLYBINS_R2_READS"] !== "1") return undefined;
  const request = getRequest() as Request & {
    runtime?: { cloudflare?: { env?: { ONLYBINS_MEDIA?: MediaBucket } } };
  };
  const bucket = request.runtime?.cloudflare?.env?.ONLYBINS_MEDIA;
  if (!bucket) throw new Error("OnlyBins media binding is missing.");
  return bucket;
}

async function putMirror(key: string, bytes: ArrayBuffer, contentType: string): Promise<void> {
  const bucket = mediaBucket();
  if (!bucket) return;
  const stored = await bucket.put(key, bytes, {
    onlyIf: new Headers({ "If-None-Match": "*" }),
    httpMetadata: { contentType },
  });
  if (!stored) throw new Error("The photo path is already in use.");
}

async function removeMirror(key: string): Promise<void> {
  const bucket = mediaBucket();
  if (!bucket) return;
  await bucket.delete(key);
  if (await bucket.head(key)) throw new Error("R2 photo removal was not confirmed.");
}

export const mirrorBinPhoto = (path: string, bytes: ArrayBuffer) =>
  putMirror(`bin-images/${path}`, bytes, "image/webp");
export async function removeBinPhotoMirror(path: string): Promise<void> {
  await Promise.all([removeMirror(`bin-images/${path}`), removeMirror(`bin-thumbnails/${path}`)]);
}
export const mirrorAvatarPhoto = (path: string, bytes: ArrayBuffer) =>
  putMirror(`avatars/${path}`, bytes, "image/jpeg");
export const removeAvatarPhotoMirror = (path: string) => removeMirror(`avatars/${path}`);

async function readPublicPhoto(
  client: SupabaseClient<Database>,
  area: "bin-images" | "avatars",
  path: string,
  thumbnail = false,
): Promise<PublicPhoto | null> {
  const bucket = mediaBucket();
  if (bucket) {
    const small = thumbnail ? await bucket.get(`bin-thumbnails/${path}`) : null;
    const object = small ?? (await bucket.get(`${area}/${path}`));
    if (object) {
      const contentType = object.httpMetadata?.contentType ?? "";
      if (!/^image\/(jpeg|png|webp|gif|avif)$/i.test(contentType)) {
        await object.body.cancel();
        return null;
      }
      return { body: object.body, contentType, etag: object.httpEtag };
    }
  }

  const { data, error } = await client.storage.from(area).download(path);
  if (error) {
    const failure = error as { status?: number; statusCode?: string | number };
    if (Number(failure.statusCode ?? failure.status) === 404) return null;
    throw new Error("Photo storage is unavailable.");
  }
  if (!data) return null;
  return { body: data, contentType: data.type || "image/webp" };
}

export const readPublicBinPhoto = (
  client: SupabaseClient<Database>,
  path: string,
  thumbnail = false,
) => readPublicPhoto(client, "bin-images", path, thumbnail);
export const readPublicAvatar = (client: SupabaseClient<Database>, path: string) =>
  readPublicPhoto(client, "avatars", path);
