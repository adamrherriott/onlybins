import { geoDistance } from "d3-geo";
import { drawShareLogo, loadShareLogo, fittedLines } from "@/lib/bin-card";
import { BRAND } from "@/lib/brand";
import { getPassportMap } from "@/lib/bin-map.functions";
import { locateBins } from "@/lib/map-places";
import { pinsFor, type Camera } from "@/lib/globe";
import { drawGlobe, loadAtlas } from "@/lib/globe-canvas";
import { passportGlobeViews } from "@/lib/passport-globe";
import { passportSummary, passportTitle, type Passport } from "@/lib/bin-passport";

export async function generatePassportCard(passport: Passport): Promise<File> {
  // Use the exact public, owner-filtered map source. No private coordinates or
  // third-party tiles, and no screenshots of browser controls.
  const bins = await getPassportMap({ data: { username: passport.username } });
  const [{ places }, atlas, logo] = await Promise.all([
    locateBins(bins),
    loadAtlas(false),
    loadShareLogo(),
    document.fonts.load("500 64px Fredoka"),
    document.fonts.load('700 32px "DM Sans"'),
    document.fonts.load('400 32px "DM Sans"'),
  ]);
  const views = passportGlobeViews(places);
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Passport card unavailable.");
  ctx.fillStyle = BRAND.shareColours.canvas;
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = BRAND.shareColours.pink;
  ctx.fillRect(0, 0, 1080, 22);
  drawShareLogo(ctx, logo, 365, 30, 350, 108);
  function text(
    value: string,
    y: number,
    size: number,
    weight = "500",
    family = "Fredoka",
    colour = "#20192d",
  ) {
    const fitted = fittedLines(ctx!, value, 980, 1, size, Math.min(size, 22), weight, family);
    ctx!.textAlign = "center";
    ctx!.font = weight + " " + fitted.size + "px " + family;
    ctx!.fillStyle = colour;
    ctx!.fillText(fitted.lines[0] ?? "", 540, y);
  }
  text("MY BIN PASSPORT", 170, 38, "700", '"DM Sans"');
  function render(view: Camera, index: number) {
    const size = views.length === 1 ? { width: 680, height: 570 } : { width: 520, height: 570 };
    // Assign each place to exactly one hemisphere, including boundary points.
    const visible = places.filter(
      (p) => geoDistance(views[0]!.centre, p.coordinates) <= Math.PI / 2 === (index === 0),
    );
    const globe = document.createElement("canvas");
    const pins = pinsFor(visible, view, size);
    drawGlobe(globe, size, view, atlas, pins, null);
    const g = globe.getContext("2d");
    if (!g) throw new Error("Globe unavailable.");
    for (const { x, y, count } of pins) {
      g.save();
      g.fillStyle = "#fa1659";
      g.strokeStyle = "white";
      g.lineWidth = 3;
      if (count === 1) {
        g.beginPath();
        g.moveTo(x, y + 2);
        g.bezierCurveTo(x - 6, y - 7, x - 17, y - 13, x - 17, y - 25);
        g.arc(x, y - 25, 17, Math.PI, 0);
        g.bezierCurveTo(x + 17, y - 13, x + 6, y - 7, x, y + 2);
        g.closePath();
        g.fill();
        g.stroke();
        g.strokeStyle = "white";
        g.lineWidth = 1.8;
        g.lineCap = "round";
        g.lineJoin = "round";
        g.stroke(new Path2D(`M${x - 7} ${y - 31}h14m-11 0v14h8v-14m-6 0v-4h4v4m-2 4v6`));
      } else {
        const label = String(count);
        g.font = "700 20px DM Sans, sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        const radius = Math.max(20, g.measureText(label).width / 2 + 7);
        g.beginPath();
        g.arc(x, y - 18, radius, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = "white";
        g.fillText(label, x, y - 18);
      }
      g.restore();
    }
    ctx!.drawImage(
      globe,
      views.length === 1 ? 200 : 20 + index * 520,
      180,
      size.width,
      size.height,
    );
  }
  views.forEach(render);
  const mapped = places.reduce((n, p) => n + p.bins.length, 0);
  text(
    mapped +
      " of " +
      bins.length +
      " approved bins mapped" +
      (views.length === 2 ? " · Both sides of the globe" : ""),
    742,
    24,
    "400",
    '"DM Sans"',
    "#665a70",
  );
  const summary = passportSummary(passport);
  text(passportTitle(passport.stamps.length), 798, 51);
  text("@" + passport.username, 844, 31, "700", '"DM Sans"');
  text(
    summary.countries +
      " / " +
      summary.total +
      " countries · " +
      summary.continents +
      " / 6 continents · " +
      passport.totalBins +
      " approved bins",
    893,
    31,
    "400",
    '"DM Sans"',
  );
  ctx.fillStyle = BRAND.shareColours.pink;
  ctx.fillRect(0, 932, 1080, 148);
  text("onlybins.app", 993, 48);
  text("International licence to flirt with rubbish.", 1040, 27, "500", '"DM Sans"');
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Passport card unavailable.");
  return new File([blob], "onlybins-bin-passport.png", { type: "image/png" });
}
