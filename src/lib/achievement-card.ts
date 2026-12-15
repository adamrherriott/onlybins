import { drawBrandIcon, fittedLines } from "@/lib/bin-card";

type AchievementCard = {
  slug: string;
  name: string;
  description: string;
  earned: string | null;
  historical: boolean;
};

const ink = "#20192d";
const pink = "#ff608e";
const background = "#fff9fc";

export function achievementDate(badge: Pick<AchievementCard, "earned" | "historical">) {
  if (!badge.earned || Number.isNaN(Date.parse(badge.earned))) return "";
  const date = new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London",
  }).format(new Date(badge.earned));
  return `${badge.historical ? "Award recorded" : "Unlocked"} ${date}`;
}

export async function generateAchievementCard(badge: AchievementCard, username: string, artwork: SVGElement): Promise<File> {
  if (!badge.earned) throw new Error("Unlock this achievement before sharing.");
  return generateSocialCard(badge, username, artwork, "ACHIEVEMENT UNLOCKED", achievementDate(badge));
}

export async function generateSocialCard(badge: Pick<AchievementCard, "slug" | "name" | "description">, username: string, artwork: SVGElement, heading: string, footerNote: string): Promise<File> {
  const icon = artwork.cloneNode(true) as SVGElement;
  icon.setAttribute("width", "300");
  icon.setAttribute("height", "300");
  icon.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const glyph = new Image();
  glyph.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(icon));
  await Promise.all([
    glyph.decode(),
    document.fonts.load("500 64px Fredoka"),
    document.fonts.load('400 32px "DM Sans"'),
    document.fonts.load('700 32px "DM Sans"'),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Cards are unavailable in this browser.");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = pink;
  ctx.fillRect(0, 0, 1080, 22);
  ctx.font = "500 64px Fredoka";
  const wordWidth = ctx.measureText("OnlyBins").width;
  const wordX = (1080 - wordWidth - 82) / 2 + 82;
  ctx.save();
  ctx.translate(wordX - 128, 19);
  drawBrandIcon(ctx);
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.fillText("Only", wordX, 108);
  ctx.fillStyle = pink;
  ctx.fillText("Bins", wordX + ctx.measureText("Only").width, 108);

  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  ctx.font = '700 28px "DM Sans"';
  ctx.fillText(heading, 540, 179);

  ctx.fillStyle = "#ffe0e9";
  ctx.beginPath();
  ctx.arc(540, 350, 151, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(glyph, 420, 230, 240, 240);

  function centreText(value: string, y: number, width: number, maxLines: number, size: number,
    minimum: number, lineHeight: number, weight: string, family: string, colour: string) {
    const layout = fittedLines(ctx!, value, width, maxLines, size, minimum, weight, family);
    ctx!.font = `${weight} ${layout.size}px ${family}`;
    ctx!.fillStyle = colour;
    const start = y - ((layout.lines.length - 1) * lineHeight) / 2;
    layout.lines.forEach((line, index) => ctx!.fillText(line, 540, start + index * lineHeight));
  }
  centreText(badge.name, 581, 930, 2, 72, 40, 76, "500", "Fredoka", ink);
  centreText(badge.description, 690, 880, 3, 34, 24, 40, "400", '"DM Sans"', ink);

  ctx.fillStyle = "#ffe0e9";
  ctx.beginPath();
  ctx.roundRect(140, 778, 800, 72, 36);
  ctx.fill();
  centreText("@" + username.replace(/^@/, ""), 824, 730, 1, 34, 24, 36, "700", '"DM Sans"', ink);
  const date = footerNote;
  if (date) {
    ctx.fillStyle = "#665a70";
    ctx.font = '400 27px "DM Sans"';
    ctx.fillText(date, 540, 891);
  }

  ctx.fillStyle = pink;
  ctx.fillRect(0, 932, 1080, 148);
  ctx.fillStyle = ink;
  ctx.font = "500 48px Fredoka";
  ctx.fillText("onlybins.app", 540, 993);
  ctx.font = '500 26px "DM Sans"';
  ctx.fillText("Finally, somewhere to send unsolicited bin pics.", 540, 1040);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Card unavailable.");
  return new File([blob], `onlybins-${badge.slug}.png`, { type: "image/png" });
}
