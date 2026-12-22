import { createFileRoute, notFound, Link, useRouterState } from "@tanstack/react-router";
import { BinProfileLink } from "@/components/bin-profile-link";
import { getCollectionPage } from "@/lib/bin-map.functions";
import { collectionPath, type BinCollection } from "@/lib/bin-collections";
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
      ? pageHead(title(c), description(c), {
          path: collectionPath(c),
          noindex: !c.indexable || c.page > 1,
        })
      : pageHead("Collection unavailable", "This collection is not available.", { noindex: true }),
  component: CollectionPage,
});
function title(c: Page) {
  return c.kind === "types"
    ? categoryLabel(c.name) + " bin photos"
    : "Bins in " + c.name + (c.country ? ", " + c.country : "");
}
function description(c: Page) {
  const count = c.total + " " + (c.total === 1 ? "photo" : "photos");
  return c.kind === "types"
    ? "Discover " +
        count +
        " in the " +
        categoryLabel(c.name) +
        " collection on OnlyBins. Browse community finds and share your own bin photos."
    : "Explore " +
        count +
        " of bins in " +
        c.name +
        (c.country ? ", " + c.country : "") +
        ". Discover local bin spotting finds and share your own on OnlyBins.";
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
        <h1 className="break-words text-2xl font-bold sm:text-3xl">{title(c)}</h1>
        <p className="text-sm text-muted-foreground">
          {c.total} {c.total === 1 ? "bin" : "bins"} · Ready to mingle
        </p>
        <p className="text-sm text-muted-foreground">{description(c)}</p>
      </header>
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3">
        {c.bins.map((b) => (
          <BinProfileLink
            key={b.id}
            to="/bin/$id"
            params={{ id: b.id }}
            source="collection-gallery"
            className="min-w-0 overflow-hidden rounded-xl border bg-card focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <img
              onError={(event) => {
                event.currentTarget.alt = "Photo unavailable. Open bin for details.";
              }}
              className="aspect-square w-full bg-muted object-cover"
              loading="lazy"
              decoding="async"
              src={"/api/public/bin-photo/" + encodeURIComponent(b.id) + "?size=thumbnail"}
              alt={b.title + " – " + categoryLabel(b.category)}
            />
            <div className="space-y-1 p-2 sm:p-3">
              <strong className="block break-words text-sm leading-snug">{b.title}</strong>
              <p className="flex items-start gap-1 break-words text-xs text-muted-foreground">
                <MapPin size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0">{[b.city, b.country].filter(Boolean).join(", ")}</span>
              </p>
            </div>
          </BinProfileLink>
        ))}
      </div>
      <nav aria-label="Collection pages" className="flex justify-between">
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
