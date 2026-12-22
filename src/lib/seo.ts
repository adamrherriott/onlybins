export const SITE_URL = "https://onlybins.app";
export const SITE_DESCRIPTION =
  "Discover funny, unusual and interesting bins around the world. Share bin photos, swipe Love or Pass and explore the free, ad-free OnlyBins community.";
export const HOME_TITLE = "OnlyBins – Tinder for bins | Bin spotting and photos";

type PageHeadOptions = {
  path?: string;
  page?: number;
  noindex?: boolean;
  image?: { url: string; alt: string; width?: number; height?: number };
  jsonLd?: Record<string, unknown>;
  fullTitle?: boolean;
};

// Escape HTML delimiters: captions and titles can contain user-submitted text.
export function serialiseJsonLd(value: Record<string, unknown>) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export function pageHead(title: string, description: string, options: PageHeadOptions = {}) {
  const fullTitle = options.fullTitle ? title : `${title} · OnlyBins`;
  const page = options.page ?? 1;
  const suffix = Number.isSafeInteger(page) && page > 1 ? "?page=" + page : "";
  const url = options.path ? `${SITE_URL}${options.path.split(/[?#]/)[0]}${suffix}` : undefined;
  const image = options.image ?? {
    url: `${SITE_URL}/icon-512.png`,
    alt: "OnlyBins – the free community for bin lovers",
  };
  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      {
        name: "robots",
        content: options.noindex ? "noindex, follow" : "index, follow, max-image-preview:large",
      },
      { property: "og:site_name", content: "OnlyBins" },
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "en_GB" },
      ...(url ? [{ property: "og:url", content: url }] : []),
      { property: "og:image", content: image.url },
      { property: "og:image:alt", content: image.alt },
      ...(options.image?.width && options.image?.height
        ? [
            { property: "og:image:width", content: String(options.image.width) },
            { property: "og:image:height", content: String(options.image.height) },
          ]
        : []),
      { name: "twitter:card", content: options.image ? "summary_large_image" : "summary" },
      { name: "twitter:title", content: fullTitle },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: image.url },
      { name: "twitter:image:alt", content: image.alt },
    ],
    links: url ? [{ rel: "canonical", href: url }] : [],
    scripts: options.jsonLd
      ? [{ type: "application/ld+json", children: serialiseJsonLd(options.jsonLd) }]
      : [],
  };
}

export const websiteSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "OnlyBins",
      alternateName: "OnlyBins app",
      description: SITE_DESCRIPTION,
      inLanguage: "en-GB",
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: "OnlyBins",
      url: `${SITE_URL}/`,
      description: SITE_DESCRIPTION,
      applicationCategory: "SocialNetworkingApplication",
      operatingSystem: "Web browser",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "GBP" },
      image: `${SITE_URL}/icon-512.png`,
      creator: { "@type": "Person", name: "Adam Herriott" },
    },
  ],
};

export function searchResponseHeaders(requestUrl: string, response: Response) {
  const url = new URL(requestUrl);
  const privatePage = /^\/(auth|reset-password|my-onlybins|upload|admin|moderation)(\/|$)/.test(
    url.pathname,
  );
  const internal = /^\/(api\/internal|_serverFn)(\/|$)/.test(url.pathname);
  const preview = url.hostname !== "onlybins.app" && url.hostname !== "www.onlybins.app";
  if (!privatePage && !internal && !preview && response.status < 400) return response;
  const headers = new Headers(response.headers);
  headers.set("X-Robots-Tag", "noindex, follow");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
