export const PUBLIC_APP_URL = "https://onlybins.app";
export function publicBinUrl(id: string) {
  return `${PUBLIC_APP_URL}/bin/${encodeURIComponent(id)}`;
}
export function publicBinPhotoUrl(id: string) {
  return `${PUBLIC_APP_URL}/api/public/bin-photo/${encodeURIComponent(id)}`;
}
export function isShareableBin(bin: { moderation_status: string } | null | undefined) {
  return bin?.moderation_status === "approved";
}

export function containRect(width: number, height: number, boxWidth: number, boxHeight: number) {
  const scale = Math.min(boxWidth / width, boxHeight / height);
  return {
    width: width * scale,
    height: height * scale,
    x: (boxWidth - width * scale) / 2,
    y: (boxHeight - height * scale) / 2,
  };
}

export function wrapText(text: string, maxWidth: number, measure: (text: string) => number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    if (line && measure(`${line} ${word}`) <= maxWidth) {
      line += ` ${word}`;
      continue;
    }
    if (line) {
      lines.push(line);
      line = "";
    }
    for (const character of word) {
      if (line && measure(line + character) > maxWidth) {
        lines.push(line);
        line = "";
      }
      line += character;
    }
  }
  if (line) lines.push(line);
  return lines;
}
