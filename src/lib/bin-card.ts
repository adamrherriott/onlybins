import { containRect, wrapText } from '@/lib/bin-sharing';

type CardBin = {
  id: string;
  title: string;
  caption?: string | null;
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
  ctx.rotate(-0.13);
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.roundRect(-23, -23, 46, 46, 12);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -10); ctx.lineTo(10, -10);
  ctx.moveTo(-6, -14); ctx.lineTo(6, -14);
  ctx.moveTo(-8, -6); ctx.lineTo(-6, 12);
  ctx.quadraticCurveTo(0, 16, 7, 12);
  ctx.lineTo(9, -6);
  ctx.moveTo(-3, -3); ctx.lineTo(-2, 8);
  ctx.moveTo(3, -3); ctx.lineTo(2, 8);
  ctx.stroke();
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

    // Contain the full approved photo so that portrait images do not lose the bin.
    ctx.fillStyle = '#f3eaf3';
    ctx.fillRect(40, 122, 1000, 530);
    const photo = containRect(bitmap.width, bitmap.height, 1000, 530);
    ctx.drawImage(bitmap, 40 + photo.x, 122 + photo.y, photo.width, photo.height);
    ctx.fillStyle = pink;
    ctx.fillRect(40, 652, 1000, 12);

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
    ctx.fillStyle = ink;
    titleLines.forEach((line, i) => ctx.fillText(line, 40, 715 + i * 50));

    const location = [bin.city, bin.country].filter(Boolean).join(', ');
    if (location) {
      const fitted = fittedLines(ctx, location, 1000, 1, 25, 21, '400');
      ctx.fillStyle = muted;
      ctx.fillText(fitted.lines[0], 44, 800);
    }

    const caption = bin.caption?.trim();
    if (caption) {
      ctx.fillStyle = '#ffe0e9';
      ctx.beginPath();
      ctx.roundRect(40, 826, 1000, 130, 22);
      ctx.fill();
      ctx.fillStyle = pink;
      ctx.fillRect(40, 848, 8, 86);
      const fitted = fittedLines(ctx, caption, 940, 3, 27, 23, '400');
      ctx.font = `400 ${fitted.size}px "DM Sans"`;
      ctx.fillStyle = ink;
      fitted.lines.forEach((line, i) => ctx.fillText(line, 68, 860 + i * 34));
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
