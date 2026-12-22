import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { attachVotingAuth } from "@/integrations/supabase/voting-auth";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { pinTable, publicPin, writePin } from "./map-pins";
import { missingDimensions } from "./image-schema";
import { webpDimensions } from "./webp-dimensions";
import { validateBin, validatePhoto } from "./bins";

export const uploadBin = createServerFn({ method: "POST" })
  .middleware([attachVotingAuth, requireSupabaseAuth])
  .validator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("Choose a photograph first.");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const photo = data.get("photo");
    if (!(photo instanceof File) || photo.type !== "image/webp") {
      throw new Error("Choose a prepared WebP photograph.");
    }
    const photoIssue = validatePhoto(photo);
    if (photoIssue) throw new Error(photoIssue);
    const read = (field: string) => {
      const value = data.get(field);
      return typeof value === "string" ? value.trim() : "";
    };
    const fields = {
      title: read("title"),
      city: read("city"),
      country: read("country"),
      category: read("category"),
      caption: read("caption"),
    };
    const issue = validateBin(fields);
    if (issue) throw new Error(issue);
    const location = read("pin");
    let pin;
    if (location) {
      try {
        pin = publicPin.parse(JSON.parse(location));
      } catch {
        throw new Error("Choose a valid pin or use town only.");
      }
    }
    const coordinates = pin ? writePin(pin) : {};
    const bytes = await photo.arrayBuffer();
    const header = new TextDecoder().decode(bytes.slice(0, 12));
    if (!header.startsWith("RIFF") || header.slice(8) !== "WEBP") {
      throw new Error("That file could not be read as a WebP photograph.");
    }
    const path = `${userId}/${crypto.randomUUID()}${read("cropped") === "1" ? "-crop" : ""}.webp`;
    const storage = supabase.storage.from("bin-images");
    const { mirrorBinPhoto, removeBinPhotoMirror } = await import("./public-media.server");
    // Supabase's existing ownership and agreement policies authorise the upload.
    const uploaded = await storage.upload(path, photo, { contentType: "image/webp" });
    if (uploaded.error) throw new Error(uploaded.error.message);
    try {
      await mirrorBinPhoto(path, bytes);
    } catch {
      // A failed conditional write does not establish ownership of an R2 object.
      await Promise.allSettled([storage.remove([path])]);
      throw new Error("Could not store your photo. Please try again.");
    }

    const dimensions = webpDimensions(bytes);
    const row = {
      ...fields,
      ...coordinates,
      owner_id: userId,
      caption: fields.caption || null,
      category: fields.category as never,
      image_path: path,
    };
    let inserted = dimensions
      ? await pinTable(supabase).insert({
          ...row,
          image_width: dimensions.width,
          image_height: dimensions.height,
        })
      : await pinTable(supabase).insert(row);
    if (dimensions && missingDimensions(inserted.error)) {
      inserted = await pinTable(supabase).insert(row);
    }
    if (inserted.error) {
      // A connection failure may occur after the database commits. Keep the
      // objects when there is no definite client/database rejection.
      if (inserted.status >= 400 && inserted.status < 500 && inserted.status !== 408) {
        await Promise.allSettled([storage.remove([path]), removeBinPhotoMirror(path)]);
      }
      throw new Error(inserted.error.message);
    }
    return { saved: true };
  });

export const deleteOwnBin = createServerFn({ method: "POST" })
  .middleware([attachVotingAuth, requireSupabaseAuth])
  .validator((input: unknown) => z.string().uuid().parse(input))
  .handler(async ({ data: id, context }) => {
    const { supabase, userId } = context;
    const deleted = await supabase
      .from("bins")
      .delete()
      .eq("id", id)
      .eq("owner_id", userId)
      .select("image_path")
      .maybeSingle();
    if (deleted.error) throw new Error(deleted.error.message);
    if (!deleted.data) throw new Error("This bin could not be deleted. Refresh and try again.");
    const path = deleted.data.image_path;
    const { removeBinPhotoMirror } = await import("./public-media.server");
    const [original, mirror] = await Promise.allSettled([
      supabase.storage.from("bin-images").remove([path]),
      removeBinPhotoMirror(path),
    ]);
    return (
      original.status === "fulfilled" && !original.value.error && mirror.status === "fulfilled"
    );
  });
