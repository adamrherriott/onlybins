import { containRect, wrapText } from '@/lib/bin-sharing';

type CardBin = { id: string; title: string; city?: string | null; country?: string | null };
export async function generateBinCard(bin: CardBin): Promise<Blob> {
  const response = await fetch(`/api/public/bin-photo/${encodeURIComponent(bin.id)}?full=1`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Photo unavailable');
  const bitmap = await createImageBitmap(await response.blob());
  try {
    await Promise.all([document.fonts.load('500 48px Fredoka'), document.fonts.load('400 28px "DM Sans"')]);
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not create card');
    const styles = getComputedStyle(document.documentElement);
    const color = (token: string) => styles.getPropertyValue(token).trim();
    ctx.fillStyle = color('--background'); ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = color('--foreground'); ctx.font = '500 46px Fredoka'; ctx.fillText('Only', 40, 66);
    ctx.fillStyle = color('--primary'); ctx.fillText('Bins', 40 + ctx.measureText('Only').width, 66);
    ctx.fillStyle = color('--muted'); ctx.fillRect(40, 94, 1000, 650);
    const photo = containRect(bitmap.width, bitmap.height, 1000, 650);
    ctx.drawImage(bitmap, 40 + photo.x, 94 + photo.y, photo.width, photo.height);
    let fontSize = 50;
    let lines: string[] = [];
    do {
      ctx.font = `500 ${fontSize}px Fredoka`;
      lines = wrapText(bin.title, 1000, text => ctx.measureText(text).width);
      if (lines.length * fontSize * 1.15 <= 150) break;
      fontSize -= 2;
    } while (fontSize >= 18);
    ctx.fillStyle = color('--foreground');
    lines.forEach((line, i) => ctx.fillText(line, 40, 796 + i * fontSize * 1.15));
    ctx.fillStyle = color('--muted-foreground'); ctx.font = '400 28px "DM Sans"';
    const location = [bin.city, bin.country].filter(Boolean).join(', ');
    const locationLines = wrapText(location, 1000, text => ctx.measureText(text).width);
    locationLines.slice(0, 2).forEach((line, i) => ctx.fillText(line, 40, 952 + i * 32));
    ctx.fillStyle = color('--foreground'); ctx.font = '500 26px "DM Sans"';
    ctx.fillText('Some bins deserve to be seen.', 40, 1032);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('Could not save card');
    return blob;
  } finally { bitmap.close(); }
}