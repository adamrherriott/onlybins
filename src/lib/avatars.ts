import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const AVATAR_BUCKET = "avatars";
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const AVATAR_URL_SECONDS = 600;
export const AVATAR_REFRESH_MS = 5 * 60 * 1000;

type Client = SupabaseClient<Database>;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Validate both path components before using them in storage or a public URL. */
export function parseAvatarPath(value: unknown, ownerId?: string) {
  if (typeof value !== "string") return null;
  const [owner, filename, extra] = value.split("/");
  if (!owner || !filename || extra !== undefined || !uuid.test(owner)) return null;
  if (ownerId !== undefined && owner !== ownerId) return null;
  if (
    filename.includes("..") ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}\.(?:jpe?g|png|webp)$/i.test(filename)
  )
    return null;
  return { path: value, owner, filename };
}

export function avatarPathForUser(value: unknown, ownerId?: string): string | null {
  return parseAvatarPath(value, ownerId)?.path ?? null;
}

export function avatarInitials(username: string): string {
  const [first, second] = username
    .trim()
    .split(/[\s_-]+/)
    .filter(Boolean);
  if (!first) return "?";
  const letters = Array.from(first);
  const initials = second ? [letters[0], Array.from(second)[0]] : letters.slice(0, 2);
  return initials.join("").toUpperCase();
}

/** Re-encoding produces a small JPEG and omits the original EXIF/location data. */
export async function prepareAvatarImage(file: File): Promise<Blob> {
  if (!imageTypes.has(file.type)) throw new Error("Choose a JPG, PNG or WebP photo.");
  if (!file.size) throw new Error("That photo is empty. Choose another one.");
  if (file.size > MAX_PHOTO_BYTES) throw new Error("Choose a photo smaller than 10 MB.");

  const objectUrl = URL.createObjectURL(file);
  const image = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error("We could not read that photo. Try a different JPG, PNG or WebP."));
      image.src = objectUrl;
    });
    if (!image.naturalWidth || !image.naturalHeight)
      throw new Error("We could not read that photo. Choose another one.");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error("Your browser could not prepare that photo. Try another browser.");
    const edge = Math.min(image.naturalWidth, image.naturalHeight);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 512, 512);
    context.drawImage(
      image,
      (image.naturalWidth - edge) / 2,
      (image.naturalHeight - edge) / 2,
      edge,
      edge,
      0,
      0,
      512,
      512,
    );
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) =>
          result
            ? resolve(result)
            : reject(new Error("We could not prepare that photo. Try another one.")),
        "image/jpeg",
        0.88,
      );
    });
    if (blob.type !== "image/jpeg" || blob.size > MAX_AVATAR_BYTES || !blob.size)
      throw new Error("We could not prepare that photo. Try another one.");
    return blob;
  } finally {
    image.onload = image.onerror = null;
    URL.revokeObjectURL(objectUrl);
  }
}

type AvatarMirror = {
  put: (path: string, bytes: ArrayBuffer) => Promise<void>;
  remove: (path: string) => Promise<void>;
};

async function discardAvatar(
  client: Client,
  ownerId: string,
  path: string | null,
  mirror?: AvatarMirror,
) {
  const ownPath = avatarPathForUser(path, ownerId);
  if (!ownPath) return;
  // A cleanup failure must not undo an already-confirmed profile update.
  try {
    await Promise.allSettled([
      client.storage.from(AVATAR_BUCKET).remove([ownPath]),
      mirror?.remove(ownPath),
    ]);
  } catch {
    /* Best effort. */
  }
}

async function persistAvatarPath(
  client: Client,
  ownerId: string,
  previousPath: string | null,
  nextPath: string | null,
  mirror?: AvatarMirror,
) {
  try {
    const update = client.from("profiles").update({ avatar_url: nextPath }).eq("id", ownerId);
    // Another tab must not overwrite a photo saved while this upload was running.
    const matched =
      previousPath === null ? update.is("avatar_url", null) : update.eq("avatar_url", previousPath);
    const { data, error } = await matched.select("avatar_url").maybeSingle();
    if (!error && data && data.avatar_url === nextPath) return;
  } catch {
    /* The connection may have dropped after the database committed. */
  }

  let current: { avatar_url: string | null } | null = null;
  try {
    const { data, error } = await client
      .from("profiles")
      .select("avatar_url")
      .eq("id", ownerId)
      .maybeSingle();
    if (!error) current = data;
  } catch {
    /* Leave the new file intact while the outcome is uncertain. */
  }
  if (current && current.avatar_url === nextPath) return;
  if (current) {
    if (nextPath) await discardAvatar(client, ownerId, nextPath, mirror);
    throw new Error("Your profile photo could not be saved. Refresh the page and try again.");
  }
  throw new Error("We could not confirm the photo change. Refresh the page before trying again.");
}

export async function replaceAvatar(
  client: Client,
  ownerId: string,
  previousPath: string | null,
  image: Blob,
  mirror?: AvatarMirror,
): Promise<string> {
  if (!uuid.test(ownerId)) throw new Error("Sign in again before changing your photo.");
  if (image.type !== "image/jpeg" || !image.size || image.size > MAX_AVATAR_BYTES)
    throw new Error("We could not prepare that photo. Try another one.");
  const path = `${ownerId}/${crypto.randomUUID()}.jpg`;
  try {
    const { error } = await client.storage.from(AVATAR_BUCKET).upload(path, image, {
      contentType: "image/jpeg",
      cacheControl: "3600",
      upsert: false,
    });
    if (error) throw error;
    if (mirror) await mirror.put(path, await image.arrayBuffer());
  } catch {
    await discardAvatar(client, ownerId, path, mirror);
    throw new Error("Your photo could not be uploaded. Check your connection and try again.");
  }
  await persistAvatarPath(client, ownerId, previousPath, path, mirror);
  await discardAvatar(client, ownerId, previousPath, mirror);
  return path;
}

export async function removeAvatar(
  client: Client,
  ownerId: string,
  previousPath: string | null,
  mirror?: AvatarMirror,
): Promise<null> {
  if (!uuid.test(ownerId)) throw new Error("Sign in again before changing your photo.");
  await persistAvatarPath(client, ownerId, previousPath, null, mirror);
  await discardAvatar(client, ownerId, previousPath, mirror);
  return null;
}

export async function avatarSignedUrl(client: Client, path: string): Promise<string> {
  if (!avatarPathForUser(path)) throw new Error("Profile photo unavailable.");
  // Use the normal browser client so the existing storage RLS remains authoritative.
  const { data, error } = await client.storage
    .from(AVATAR_BUCKET)
    .createSignedUrl(path, AVATAR_URL_SECONDS);
  if (error || !data?.signedUrl) throw new Error("Profile photo unavailable.");
  return data.signedUrl;
}
