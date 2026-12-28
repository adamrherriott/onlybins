import { describe, expect, it } from "vitest";
import {
  HOME_TITLE,
  SITE_URL,
  pageHead,
  searchResponseHeaders,
  serialiseJsonLd,
  websiteSchema,
} from "@/lib/seo";
import { buildSitemap, sitemapPages } from "@/lib/sitemap";

describe("public search metadata", () => {
  it("uses the production canonical without tracking or leaderboard filters", () => {
    const head = pageHead("The Binboard", "Community favourites.", {
      path: "/binboard?period=week&utm_source=test",
    });
    expect(head.links).toEqual([{ rel: "canonical", href: `${SITE_URL}/binboard` }]);
    expect(head.meta).toContainEqual({ property: "og:url", content: `${SITE_URL}/binboard` });
    expect(JSON.stringify(head)).not.toMatch(/Lovable/i);
  });

  it("gives the homepage an explicit brand identity and free app description", () => {
    const head = pageHead(HOME_TITLE, "Free bin spotting app.", {
      path: "/",
      fullTitle: true,
      jsonLd: websiteSchema,
    });
    expect(head.meta).toContainEqual({ title: HOME_TITLE });
    expect(HOME_TITLE).toBe("OnlyBins – Tinder for bins | Bin spotting and photos");
    const graph = JSON.parse(head.scripts[0]!.children)["@graph"];
    expect(graph.find((item: { "@type": string }) => item["@type"] === "WebSite").name).toBe(
      "OnlyBins",
    );
    expect(
      graph.find((item: { "@type": string }) => item["@type"] === "WebApplication").offers.price,
    ).toBe("0");
  });

  it("uses the bin photo without leaving a competing default preview image", () => {
    const head = pageHead("The Royal Flush", "Bangkok bin photo.", {
      path: "/bin/123",
      image: { url: `${SITE_URL}/api/public/bin-photo/123`, alt: "A recycling station in Bangkok" },
    });
    expect(head.meta.filter((tag) => "property" in tag && tag.property === "og:image")).toEqual([
      { property: "og:image", content: `${SITE_URL}/api/public/bin-photo/123` },
    ]);
    expect(head.meta).toContainEqual({ name: "twitter:card", content: "summary_large_image" });
  });

  it("escapes user content so JSON-LD cannot close its script element", () => {
    const value = { caption: '</script><script>alert("x")</script> & a > b' };
    const encoded = serialiseJsonLd(value);
    expect(encoded).not.toContain("<");
    expect(encoded).not.toContain("&");
    expect(JSON.parse(encoded)).toEqual(value);
  });

  it("marks unavailable bins as noindex", () => {
    expect(pageHead("Bin unavailable", "Unavailable.", { noindex: true }).meta).toContainEqual({
      name: "robots",
      content: "noindex, follow",
    });
  });
});

describe("indexing response headers", () => {
  it.each([
    "/auth",
    "/reset-password?token=test",
    "/my-onlybins",
    "/my-onlybins/communications",
    "/upload",
    "/admin",
    "/moderation",
    "/api/internal/push-batch",
    "/_serverFn/test",
  ])("excludes %s even before client authentication loads", (path) => {
    const response = searchResponseHeaders(
      `${SITE_URL}${path}`,
      new Response("private", { headers: { "Cache-Control": "no-store" } }),
    );
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, follow");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("excludes preview hosts and error pages", () => {
    expect(
      searchResponseHeaders(
        "https://preview.example.workers.dev/about",
        new Response("preview"),
      ).headers.get("X-Robots-Tag"),
    ).toContain("noindex");
    expect(
      searchResponseHeaders(
        `${SITE_URL}/missing`,
        new Response("missing", { status: 404 }),
      ).headers.get("X-Robots-Tag"),
    ).toContain("noindex");
  });

  it.each(["/", "/about", "/bin/123", "/api/public/bin-photo/123", "/sitemap.xml"])(
    "allows production public content at %s",
    (path) => {
      expect(
        searchResponseHeaders(`${SITE_URL}${path}`, new Response("public")).headers.has(
          "X-Robots-Tag",
        ),
      ).toBe(false);
    },
  );
});

describe("sitemap output", () => {
  it("lists canonical public pages and supplied bins, without private routes or fabricated dates", () => {
    const xml = buildSitemap([
      { id: "approved-bin", updated_at: "2026-12-09T09:00:00Z" },
      { id: "another", updated_at: "invalid" },
    ]);
    const document = new DOMParser().parseFromString(xml, "application/xml");
    expect(document.querySelector("parsererror")).toBeNull();
    const urls = Array.from(document.querySelectorAll("url"));
    expect(urls).toHaveLength(sitemapPages.length + 2);
    const imageNamespace = "http://www.google.com/schemas/sitemap-image/1.1";
    expect(
      Array.from(document.getElementsByTagNameNS(imageNamespace, "loc")).map(
        (node) => node.textContent,
      ),
    ).toEqual([
      `${SITE_URL}/api/public/bin-photo/approved-bin`,
      `${SITE_URL}/api/public/bin-photo/another`,
    ]);
    for (const url of urls) {
      const page = url.getElementsByTagNameNS(
        "http://www.sitemaps.org/schemas/sitemap/0.9",
        "loc",
      )[0]?.textContent;
      expect(url.getElementsByTagNameNS(imageNamespace, "image").length).toBe(
        page?.includes("/bin/") ? 1 : 0,
      );
    }
    expect(
      urls.find((url) => url.textContent?.includes("/bin/approved-bin"))?.querySelector("lastmod")
        ?.textContent,
    ).toBe("2026-12-09T09:00:00.000Z");
    expect(
      urls.find((url) => url.textContent?.includes("/bin/another"))?.querySelector("lastmod"),
    ).toBeNull();
    expect(xml).not.toMatch(
      /\/auth|\/admin|\/upload|\/moderation|\/my-onlybins|changefreq|priority/,
    );
  });
});
