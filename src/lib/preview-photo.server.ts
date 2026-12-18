// Conditional exports select the native WASM-module entry on Workers and the inline entry in local development.
import { PhotonImage, SamplingFilter, resize } from "@cf-wasm/photon";

export async function previewPhoto(blob: Blob) {
  if (blob.size > 10 * 1024 * 1024) throw new Error("Photo too large");
  const image = PhotonImage.new_from_byteslice(new Uint8Array(await blob.arrayBuffer()));
  try {
    const width = image.get_width(),
      height = image.get_height();
    if (width * height > 16000000) throw new Error("Photo too large");
    const scale = Math.min(1, 1200 / width, 630 / height);
    const output = resize(
      image,
      Math.max(1, Math.round(width * scale)),
      Math.max(1, Math.round(height * scale)),
      SamplingFilter.Triangle,
    );
    try {
      return new Blob([new Uint8Array(output.get_bytes_jpeg(80))], { type: "image/jpeg" });
    } finally {
      output.free();
    }
  } finally {
    image.free();
  }
}
