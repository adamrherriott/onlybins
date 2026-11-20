import { containRect, wrapText } from '@/lib/bin-sharing';

type CardBin = {
  id: string;
  title: string;
  caption?: string | null;
  username?: string | null;
  city?: string | null;
  country?: string | null;
  loveCount?: number;
};

const ink = '#20192d';
const pink = '#ff608e';
const muted = '#777180';
const background = '#fff9fc';

function fittedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
  size: number,
  minSize: number,
  font: string,
) {
  let lines: string[] = [];
  for (let px = size; px >= minSize; px -= 2) {
    ctx.font = `${font} ${px}px "DM Sans"`;
    lines = wrapText(text, maxWidth, value => ctx.measureText(value).width);
    if (lines.length <= maxLines) return { lines, size: px };
  }

  ctx.font = `${font} ${minSize}px "DM Sans"`;
  const visible = lines.slice(0, maxLines);
  let last = visible[maxLines - 1].replace(/\s+$/, '');
  while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
  visible[maxLines - 1] = `${last.trimEnd()}…`;
  return { lines: visible, size: minSize };
}

function drawBrandIcon(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(70, 70);
  ctx.rotate(-8 * Math.PI / 180);
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.roundRect(-23, -25, 46, 50, 14);
  ctx.fill();
  // Match the app header's Lucide Trash2 icon (24px viewBox, 2.2px stroke).
  ctx.scale(1.25, 1.25);
  ctx.translate(-12, -12);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const path of [
    'M10 11v6',
    'M14 11v6',
    'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6',
    'M3 6h18',
    'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
  ]) ctx.stroke(new Path2D(path));
  ctx.restore();
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.moveTo(x, y + 29);
  ctx.bezierCurveTo(x - 34, y + 6, x - 22, y - 14, x, y + 1);
  ctx.bezierCurveTo(x + 22, y - 14, x + 34, y + 6, x, y + 29);
  ctx.fill();
}

export async function generateBinCard(bin: CardBin): Promise<Blob> {
  const response = await fetch(`/api/public/bin-photo/${encodeURIComponent(bin.id)}?full=1`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Photo unavailable');
  const bitmap = await createImageBitmap(await response.blob());

  try {
    await Promise.all([
      document.fonts.load('500 48px Fredoka'),
      document.fonts.load('400 28px "DM Sans"'),
      document.fonts.load('700 28px "DM Sans"'),
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not create card');

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = pink;
    ctx.fillRect(0, 0, 1080, 22);
    drawBrandIcon(ctx);
    ctx.font = '500 48px Fredoka';
    ctx.fillStyle = ink;
    ctx.fillText('Only', 112, 86);
    ctx.fillStyle = pink;
    ctx.fillText('Bins', 112 + ctx.measureText('Only').width, 86);

    let titleSize = 46;
    let titleLines: string[] = [];
    do {
      ctx.font = `500 ${titleSize}px Fredoka`;
      titleLines = wrapText(bin.title, 1000, text => ctx.measureText(text).width);
      if (titleLines.length <= 2) break;
      titleSize -= 2;
    } while (titleSize >= 24);
    if (titleLines.length > 2) {
      titleLines = titleLines.slice(0, 2);
      let last = titleLines[1];
      while (last && ctx.measureText(`${last}…`).width > 1000) last = last.slice(0, -1);
      titleLines[1] = `${last.trimEnd()}…`;
    }
    const caption = bin.caption?.trim();
    const captionLayout = caption ? fittedLines(ctx, caption, 940, 3, 27, 23, '400') : null;
    // Give short captions more photo space, while reserving room for longer text.
    const photoHeight = Math.max(470, 590 - (titleLines.length - 1) * 45 - ((captionLayout?.lines.length ?? 1) - 1) * 30);
    ctx.fillStyle = '#f3eaf3';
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
      const fitted = fittedLines(ctx, `by @${username.replace(/^@/, '')}`, 1000, 1, 25, 19, '700');
      ctx.fillStyle = ink;
      ctx.fillText(fitted.lines[0], 44, usernameY);
    }
    const location = [bin.city, bin.country].filter(Boolean).join(', ');
    const locationY = username ? usernameY + 36 : titleBottom + 47;
    if (location) {
      const fitted = fittedLines(ctx, location, 1000, 1, 25, 21, '400');
      ctx.fillStyle = muted;
      ctx.fillText(fitted.lines[0], 44, locationY);
    }

    if (captionLayout) {
      const panelTop = (location ? locationY : username ? usernameY : titleBottom) + 24;
      const panelHeight = 42 + captionLayout.lines.length * 34;
      ctx.fillStyle = '#ffe0e9';
      ctx.beginPath();
      ctx.roundRect(40, panelTop, 1000, panelHeight, 22);
      ctx.fill();
      ctx.fillStyle = pink;
      ctx.fillRect(40, panelTop + 20, 8, panelHeight - 40);
      ctx.font = `400 ${captionLayout.size}px "DM Sans"`;
      ctx.fillStyle = ink;
      captionLayout.lines.forEach((line, i) => ctx.fillText(line, 68, panelTop + 42 + i * 34));
    }

    ctx.strokeStyle = '#eed9e5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 970);
    ctx.lineTo(1040, 970);
    ctx.stroke();
    drawHeart(ctx, 60, 995);
    ctx.fillStyle = ink;
    ctx.font = '700 26px "DM Sans"';
    const loveCount = Math.max(0, Math.trunc(bin.loveCount ?? 0));
    ctx.fillText(`${loveCount.toLocaleString('en-GB')} ${loveCount === 1 ? 'vote' : 'votes'}`, 94, 1017);
    ctx.fillStyle = muted;
    ctx.font = '400 18px "DM Sans"';
    const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());
    ctx.fillText(`As of ${date}`, 94, 1044);
    ctx.textAlign = 'right';
    ctx.fillText('Some bins deserve to be seen.', 1040, 1017);

    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not save card');
    return blob;
  } finally {
    bitmap.close();
  }
}
