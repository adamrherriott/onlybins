import { containRect, wrapText } from "@/lib/bin-sharing";
import { BRAND } from "@/lib/brand";

export type ShareableBin = {
  id: string;
  title: string;
  caption?: string | null;
  username?: string | null;
  city?: string | null;
  country?: string | null;
  loveCount?: number;
};

const { ink, pink, canvas: background, caption: captionColour, photoBed } = BRAND.shareColours;
const muted = BRAND.colours.mutedInk;

export function fittedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  size: number,
  minSize: number,
  weight: string,
  family = '"DM Sans"',
) {
  let lines: string[] = [];
  for (let px = size; px >= minSize; px -= 2) {
    ctx.font = `${weight} ${px}px ${family}`;
    lines = wrapText(text, maxWidth, (value) => ctx.measureText(value).width);
    if (lines.length <= maxLines) return { lines, size: px };
  }

  ctx.font = `${weight} ${minSize}px ${family}`;
  const visible = lines.slice(0, maxLines);
  const last = Array.from(visible.pop()?.trimEnd() ?? "");
  while (last.length && ctx.measureText(`${last.join("")}…`).width > maxWidth) last.pop();
  visible.push(`${last.join("").trimEnd()}…`);
  return { lines: visible, size: minSize };
}

// All share formats use the same outlined, same-origin master.
export async function loadShareLogo(): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = BRAND.logos.split;
  await image.decode();
  if (!image.naturalWidth || !image.naturalHeight) throw new Error("OnlyBins logo unavailable");
  return image;
}

export function drawShareLogo(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const fitted = containRect(image.naturalWidth, image.naturalHeight, width, height);
  ctx.drawImage(image, x + fitted.x, y + fitted.y, fitted.width, fitted.height);
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.moveTo(x, y + 29);
  ctx.bezierCurveTo(x - 34, y + 6, x - 22, y - 14, x, y + 1);
  ctx.bezierCurveTo(x + 22, y - 14, x + 34, y + 6, x, y + 29);
  ctx.fill();
}

export async function generateBinCard(bin: ShareableBin): Promise<Blob> {
  const response = await fetch(`/api/public/bin-photo/${encodeURIComponent(bin.id)}?full=1`, {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Photo unavailable");
  const bitmap = await createImageBitmap(await response.blob());

  try {
    const [logo] = await Promise.all([
      loadShareLogo(),
      document.fonts.load("500 48px Fredoka"),
      document.fonts.load('400 28px "DM Sans"'),
      document.fonts.load('700 28px "DM Sans"'),
    ]);
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not create card");

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = pink;
    ctx.fillRect(0, 0, 1080, 22);
    drawShareLogo(ctx, logo, 40, 31, 250, 80);

    const { lines: titleLines, size: titleSize } = fittedLines(
      ctx,
      bin.title,
      1000,
      2,
      46,
      24,
      "500",
      "Fredoka",
    );
    const caption = bin.caption?.trim();
    const captionLayout = caption ? fittedLines(ctx, caption, 940, 3, 27, 23, "400") : null;
    // Give short captions more photo space, while reserving room for longer text.
    const photoHeight = Math.max(
      470,
      590 - (titleLines.length - 1) * 45 - ((captionLayout?.lines.length ?? 1) - 1) * 30,
    );
    ctx.fillStyle = photoBed;
    ctx.fillRect(40, 122, 1000, photoHeight);
    const photo = containRect(bitmap.width, bitmap.height, 1000, photoHeight);
    ctx.drawImage(bitmap, 40 + photo.x, 122 + photo.y, photo.width, photo.height);
    ctx.fillStyle = pink;
    ctx.fillRect(40, 122 + photoHeight, 1000, 12);

    const titleY = 122 + photoHeight + 55;
    ctx.font = `500 ${titleSize}px Fredoka`;
    ctx.fillStyle = ink;
    titleLines.forEach((line, i) => ctx.fillText(line, 40, titleY + i * 48));
    const titleBottom = titleY + (titleLines.length - 1) * 48;

    const username = bin.username?.trim();
    const usernameY = titleBottom + 40;
    if (username) {
      const fitted = fittedLines(ctx, `by @${username.replace(/^@/, "")}`, 1000, 1, 25, 19, "700");
      ctx.fillStyle = ink;
      ctx.fillText(fitted.lines.join(""), 44, usernameY);
    }
    const location = [bin.city, bin.country].filter(Boolean).join(", ");
    const locationY = username ? usernameY + 36 : titleBottom + 47;
    if (location) {
      const fitted = fittedLines(ctx, location, 1000, 1, 25, 21, "400");
      ctx.fillStyle = muted;
      ctx.fillText(fitted.lines.join(""), 44, locationY);
    }

    if (captionLayout) {
      const panelTop = (location ? locationY : username ? usernameY : titleBottom) + 24;
      const panelHeight = 42 + captionLayout.lines.length * 34;
      ctx.fillStyle = captionColour;
      ctx.beginPath();
      ctx.roundRect(40, panelTop, 1000, panelHeight, 22);
      ctx.fill();
      ctx.fillStyle = pink;
      ctx.fillRect(40, panelTop + 20, 8, panelHeight - 40);
      ctx.font = `400 ${captionLayout.size}px "DM Sans"`;
      ctx.fillStyle = ink;
      captionLayout.lines.forEach((line, i) => ctx.fillText(line, 68, panelTop + 42 + i * 34));
    }

    ctx.strokeStyle = "#eed9e5";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 970);
    ctx.lineTo(1040, 970);
    ctx.stroke();
    drawHeart(ctx, 60, 995);
    ctx.fillStyle = ink;
    ctx.font = '700 26px "DM Sans"';
    const loveCount = Math.max(0, Math.trunc(bin.loveCount ?? 0));
    ctx.fillText(
      `${loveCount.toLocaleString("en-GB")} ${loveCount === 1 ? "vote" : "votes"}`,
      94,
      1017,
    );
    ctx.fillStyle = muted;
    ctx.font = '400 18px "DM Sans"';
    const date = new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date());
    ctx.fillText(`As of ${date}`, 94, 1044);
    ctx.textAlign = "right";
    ctx.fillText(BRAND.photographyTagline, 1040, 1017);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Could not save card");
    return blob;
  } finally {
    bitmap.close();
  }
}
