import { SITE_URL } from "./seo";

export const sitemapPages = [
  "/",
  "/map",
  "/about",
  "/press",
  "/binboard",
  "/binfluencers",
  "/terms",
  "/privacy",
];

function escapeXml(value: string) {
  return value.replace(
    /[<>&"']/g,
    (character) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[character]!,
  );
}

export function buildSitemap(bins: { id: string; updated_at: string }[]) {
  const urls = [
    ...sitemapPages.map((path) => `<url><loc>${SITE_URL}${path}</loc></url>`),
    ...bins.map((bin) => {
      const date = Date.parse(bin.updated_at);
      const modified = Number.isNaN(date)
        ? ""
        : `<lastmod>${new Date(date).toISOString()}</lastmod>`;
      return `<url><loc>${escapeXml(`${SITE_URL}/bin/${encodeURIComponent(bin.id)}`)}</loc>${modified}</url>`;
    }),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}
