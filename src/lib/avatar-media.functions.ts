import { createServerFn } from "@tanstack/react-start";
import { attachVotingAuth } from "@/integrations/supabase/voting-auth";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { avatarPathForUser, MAX_AVATAR_BYTES, removeAvatar, replaceAvatar } from "./avatars";

export const changeAvatar = createServerFn({ method: "POST" })
  .middleware([attachVotingAuth, requireSupabaseAuth])
  .validator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("Invalid profile photo request.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const previous = data.get("previousPath");
    if (previous !== null && !avatarPathForUser(previous, userId)) {
      throw new Error("Refresh your profile before changing its photo.");
    }
    const previousPath = typeof previous === "string" ? previous : null;
    const { mirrorAvatarPhoto, removeAvatarPhotoMirror } = await import("./public-media.server");
    const mirror = { put: mirrorAvatarPhoto, remove: removeAvatarPhotoMirror };
    const action = data.get("action");
    if (action === "remove") return removeAvatar(supabase, userId, previousPath, mirror);
    const photo = data.get("photo");
    if (
      action !== "upload" ||
      !(photo instanceof File) ||
      photo.type !== "image/jpeg" ||
      photo.size < 3 ||
      photo.size > MAX_AVATAR_BYTES
    ) {
      throw new Error("We could not prepare that photo. Try another one.");
    }
    const signature = new Uint8Array(await photo.slice(0, 3).arrayBuffer());
    if (signature[0] !== 255 || signature[1] !== 216 || signature[2] !== 255) {
      throw new Error("Choose a valid JPEG profile photo.");
    }
    return replaceAvatar(supabase, userId, previousPath, photo, mirror);
  });
