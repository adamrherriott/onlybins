import { PhotoImage } from "@/components/photo-image";
import { CollectionSkeleton } from "@/components/page-skeletons";
import { createFileRoute, notFound, Link, useRouterState } from "@tanstack/react-router";
import { BinProfileLink } from "@/components/bin-profile-link";
import { getCollectionPage } from "@/lib/bin-map.functions";
import { useCallback, useState } from "react";
import { collectionTitle, collectionPath, type BinCollection } from "@/lib/bin-collections";
import { categoryLabel, pageHead } from "@/lib/bins";
import { ArrowLeft, MapPin } from "lucide-react";
import { useBrowseState } from "@/lib/use-browse-state";
type Page = NonNullable<Awaited<ReturnType<typeof getCollectionPage>>>;
export const Route = createFileRoute("/collections/$kind/$slug")({
  validateSearch: (search): { page?: number } =>
    typeof search["page"] === "number" && Number.isSafeInteger(search["page"]) && search["page"] > 1
      ? { page: search["page"] }
      : {},
  loaderDeps: ({ search }) => ({ page: search.page ?? 1 }),
  loader: async ({ params, deps }) => {
    if (!["types", "countries", "cities"].includes(params.kind)) throw notFound();
    const collection = await getCollectionPage({
      data: { kind: params.kind as BinCollection["kind"], slug: params.slug, page: deps.page },
    });
    if (!collection) throw notFound();
    return collection;
  },
  head: ({ loaderData: c }) =>
    c
      ? pageHead(collectionTitle(c) + pageLabel(c), description(c), {
          path: collectionPath(c),
          page: c.page,
          noindex: !c.indexable || c.page > 1,
        })
      : pageHead("Collection unavailable", "This collection is not available.", { noindex: true }),
  pendingComponent: CollectionSkeleton,
  pendingMs: 180,
  pendingMinMs: 0,
  component: CollectionPage,
});
function pageLabel(c: Page) {
  return c.page > 1 ? " · Page " + c.page : "";
}
function description(c: Page) {
  const count = c.total + " " + (c.total === 1 ? "photo" : "photos");
  return collectionTitle(c) + pageLabel(c) + " · " + count + " from the OnlyBins community.";
}
function CollectionPage() {
  const c = Route.useLoaderData();
  return <CollectionGallery key={c.kind + ":" + c.slug} c={c} />;
}
function CollectionGallery({ c }: { c: Page }) {
  useBrowseState(0);
  const onlybinsMapEntry = useRouterState({ select: (s) => s.location.state.onlybinsMapEntry });
  const params = { kind: c.kind, slug: c.slug };
  return (
    <section className="min-w-0 space-y-4" aria-label="Bin collection">
      <Link
        to="/map"
        search={{}}
        state={{ onlybinsMapEntry }}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline"
      >
        <ArrowLeft size={18} aria-hidden="true" /> World Bin Map
      </Link>
      <header className="space-y-1">
        <h1 className="break-words text-2xl font-bold sm:text-3xl">
          {collectionTitle(c)}
          {pageLabel(c)}
        </h1>
        <p className="text-sm text-muted-foreground">
          {c.total} {c.total === 1 ? "bin" : "bins"} · Ready to mingle
        </p>
      </header>
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3">
        {c.bins.map((b) => (
          <GalleryCard key={b.id} b={b} />
        ))}
      </div>
      <nav aria-label="Collection pages" className="flex flex-wrap justify-between gap-2">
        {c.page > 1 && (
          <Link
            to="/collections/$kind/$slug"
            params={params}
            state={{ onlybinsMapEntry }}
            search={c.page === 2 ? {} : { page: c.page - 1 }}
            className="inline-flex min-h-11 items-center underline"
          >
            Previous bins
          </Link>
        )}
        {c.total > c.page * 24 && (
          <Link
            to="/collections/$kind/$slug"
            params={params}
            state={{ onlybinsMapEntry }}
            search={{ page: c.page + 1 }}
            className="ml-auto inline-flex min-h-11 items-center underline"
          >
            Next bins
          </Link>
        )}
      </nav>
    </section>
  );
}

function GalleryCard({ b }: { b: Page["bins"][number] }) {
  const [failed, setFailed] = useState(false);
  const unavailable = useCallback(() => setFailed(true), []);
  return (
    <div className="min-w-0">
      <BinProfileLink
        to="/bin/$id"
        params={{ id: b.id }}
        source="collection-gallery"
        className="block min-w-0 overflow-hidden rounded-xl border bg-card focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {failed ? (
          <span className="flex aspect-square items-center justify-center bg-muted p-2 text-sm">
            Photo unavailable
          </span>
        ) : (
          <PhotoImage
            onUnavailable={unavailable}
            className="aspect-square w-full bg-muted object-cover"
            loading="lazy"
            decoding="async"
            src={"/api/public/bin-photo/" + encodeURIComponent(b.id) + "?size=thumbnail"}
            alt={b.title + " – " + categoryLabel(b.category)}
          />
        )}
        <div className="space-y-1 p-2 sm:p-3">
          <strong className="block break-words text-sm leading-snug">{b.title}</strong>
          <p className="flex items-start gap-1 break-words text-xs text-muted-foreground">
            <MapPin size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0">{[b.city, b.country].filter(Boolean).join(", ")}</span>
          </p>
        </div>
      </BinProfileLink>
      {failed && (
        <button
          type="button"
          className="min-h-11 w-full text-sm font-semibold underline"
          aria-label={"Retry photo for " + b.title}
          onClick={() => setFailed(false)}
        >
          Retry photo
        </button>
      )}
    </div>
  );
}
