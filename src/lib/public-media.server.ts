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
  const allowed = /^image\/(jpeg|png|webp|gif|avif)$/i;
  const bucket = mediaBucket();
  let readFailed = false;
  if (bucket) {
    // A broken derivative must not make the original unavailable.
    const keys = thumbnail ? [`bin-thumbnails/${path}`, `${area}/${path}`] : [`${area}/${path}`];
    for (const key of keys) {
      try {
        const object = await bucket.get(key);
        if (!object) continue;
        const contentType = object.httpMetadata?.contentType ?? "";
        if (allowed.test(contentType))
          return { body: object.body, contentType, etag: object.httpEtag };
        await object.body.cancel();
        readFailed = true;
      } catch {
        readFailed = true;
      }
    }
  }

  const { data, error } = await client.storage.from(area).download(path);
  if (error) {
    const failure = error as { status?: number; statusCode?: string | number };
    if (!readFailed && Number(failure.statusCode ?? failure.status) === 404) return null;
    throw new Error("Photo storage is unavailable.");
  }
  if (!readFailed && !data) return null;
  if (!data || !allowed.test(data.type)) throw new Error("Photo storage is unavailable.");
  return { body: data, contentType: data.type };
}

export const readPublicBinPhoto = (
  client: SupabaseClient<Database>,
  path: string,
  thumbnail = false,
) => readPublicPhoto(client, "bin-images", path, thumbnail);
export const readPublicAvatar = (client: SupabaseClient<Database>, path: string) =>
  readPublicPhoto(client, "avatars", path);
