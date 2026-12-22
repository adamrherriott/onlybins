export function webpDimensions(bytes: ArrayBuffer): { width: number; height: number } | null {
  const b = new Uint8Array(bytes);
  const v = new DataView(bytes);
  const tag = (i: number) => String.fromCharCode(...b.subarray(i, i + 4));
  if (b.length < 20 || tag(0) !== "RIFF" || tag(8) !== "WEBP") return null;
  const u24 = (i: number) => b[i]! + b[i + 1]! * 256 + b[i + 2]! * 65536;
  for (let i = 12; i + 8 <= b.length;) {
    const size = v.getUint32(i + 4, true);
    const p = i + 8;
    if (size > b.length - p) return null;
    let width = 0,
      height = 0;
    if (tag(i) === "VP8X" && size >= 10) {
      width = 1 + u24(p + 4);
      height = 1 + u24(p + 7);
    } else if (tag(i) === "VP8L" && size >= 5 && b[p] === 0x2f) {
      const bits = v.getUint32(p + 1, true);
      width = 1 + (bits & 0x3fff);
      height = 1 + ((bits >>> 14) & 0x3fff);
    } else if (
      tag(i) === "VP8 " &&
      size >= 10 &&
      b[p + 3] === 0x9d &&
      b[p + 4] === 1 &&
      b[p + 5] === 0x2a
    ) {
      width = v.getUint16(p + 6, true) & 0x3fff;
      height = v.getUint16(p + 8, true) & 0x3fff;
    }
    if (width > 0 && height > 0 && width <= 16384 && height <= 16384) return { width, height };
    i = p + size + (size % 2);
  }
  return null;
}
