import { describe, it, expect } from "vitest";
import { webpDimensions } from "@/lib/webp-dimensions";
import { pageHead } from "@/lib/seo";

function fixture(tag: string, payload: number[]) {
  const b = new Uint8Array(20 + payload.length + (payload.length % 2));
  b.set(new TextEncoder().encode("RIFF"), 0);
  b.set(new TextEncoder().encode("WEBP" + tag), 8);
  const v = new DataView(b.buffer);
  v.setUint32(4, b.length - 8, true);
  v.setUint32(16, payload.length, true);
  b.set(payload, 20);
  return b.buffer;
}
describe("encoded photo dimensions", () => {
  it("reads extended WebP canvas", () => {
    expect(webpDimensions(fixture("VP8X", [0, 0, 0, 0, 223, 1, 0, 87, 2, 0]))).toEqual({
      width: 480,
      height: 600,
    });
  });
  it("reads lossless WebP", () => {
    expect(webpDimensions(fixture("VP8L", [47, 63, 192, 11, 0]))).toEqual({
      width: 64,
      height: 48,
    });
  });
  it("reads lossy WebP", () => {
    expect(webpDimensions(fixture("VP8 ", [0, 0, 0, 157, 1, 42, 64, 0, 48, 0]))).toEqual({
      width: 64,
      height: 48,
    });
  });
  it("does not guess invalid or truncated dimensions", () => {
    expect(webpDimensions(new ArrayBuffer(12))).toBeNull();
    expect(webpDimensions(fixture("VP8X", [0, 0]))).toBeNull();
  });
  it("only publishes known paired dimensions", () => {
    const image = { url: "https://onlybins.app/photo", alt: "Bin" };
    expect(pageHead("Bin", "Photo", { image }).meta).not.toContainEqual({
      property: "og:image:width",
      content: "480",
    });
    expect(
      pageHead("Bin", "Photo", { image: { ...image, width: 480, height: 600 } }).meta,
    ).toContainEqual({ property: "og:image:width", content: "480" });
    expect(
      pageHead("Bin", "Photo", { image: { ...image, width: 480, height: 600 } }).meta,
    ).toContainEqual({ property: "og:image:height", content: "600" });
  });
});
