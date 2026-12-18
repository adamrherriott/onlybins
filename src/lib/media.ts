import { supabase } from "@/integrations/supabase/client";

export type ImageCrop = { x: number; y: number; width: number; height: number };

/** Decode and re-encode an image as WebP, removing EXIF/GPS metadata and capping its size. */
export async function reencodeImage(
  file: File,
  maxSide = 2000,
  crop?: ImageCrop,
  onCompress?: () => void,
): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That file couldn’t be read as a photograph.");
  }
  const area = crop ?? { x: 0, y: 0, width: bitmap.width, height: bitmap.height };
  const scale = Math.min(1, maxSide / Math.max(area.width, area.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(area.width * scale));
  canvas.height = Math.max(1, Math.round(area.height * scale));
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser couldn’t prepare this photograph.");
    ctx.drawImage(
      bitmap,
      area.x,
      area.y,
      area.width,
      area.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  } finally {
    bitmap.close();
  }
  onCompress?.();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.85),
  );
  if (!blob) throw new Error("Your browser couldn’t prepare this photograph.");
  return blob;
}

export async function signedUrls(bucket: "bin-images" | "avatars", paths: string[]) {
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return {} as Record<string, string>;
  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(unique, 3600);
  if (error) throw error;
  const out: Record<string, string> = {};
  for (const item of data ?? []) if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  return out;
}
