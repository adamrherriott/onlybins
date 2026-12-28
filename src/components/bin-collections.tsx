import { useReflowMotion } from "@/hooks/use-reflow-motion";
import { useRouteChunkWarmup } from "@/hooks/use-route-chunk-warmup";
import { useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  collectionTypeName,
  matchesCollection,
  buildCollections,
  collectionKinds,
  type CollectionKind,
} from "@/lib/bin-collections";
import { type MapBin } from "@/lib/map-places";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight, Search, X } from "lucide-react";
import { initialCollectionBrowserState, type CollectionBrowserState } from "@/lib/bin-collections";
export function CollectionBrowser({
  bins,
  state,
  setState,
}: {
  bins: MapBin[];
  state?: CollectionBrowserState;
  setState?: Dispatch<SetStateAction<CollectionBrowserState>>;
}) {
  const warm = useRouteChunkWarmup();
  const mapKey = useRouterState({ select: (s) => s.location.state.__TSR_key });
  const searchInput = useRef<HTMLInputElement>(null);
  const [local, setLocal] = useState(initialCollectionBrowserState);
  const { kind, query, sort, page } = state ?? local;
  const update = setState ?? setLocal;
  const setKind = (kind: CollectionKind) => update((s) => ({ ...s, kind }));
  const setQuery = (query: string) => update((s) => ({ ...s, query }));
  const setSort = (sort: string) => update((s) => ({ ...s, sort }));
  const setPage = (page: number | ((p: number) => number)) =>
    update((s) => ({ ...s, page: typeof page === "function" ? page(s.page) : page }));
  function clearSearch() {
    setQuery("");
    setPage(1);
    searchInput.current?.focus();
  }
  const collections = useMemo(() => buildCollections(bins), [bins]);
  const filteredRows = collections
    .filter((c) => c.kind === kind)
    .map((c) => ({ ...c, label: c.kind === "types" ? collectionTypeName(c.name) : c.name }))
    .filter((c) => matchesCollection(c, c.label, query));
  const sortedRows = (order: string) =>
    order === "name"
      ? [...filteredRows].sort((a, b) => a.label.localeCompare(b.label, "en-GB"))
      : filteredRows;
  const rows = sortedRows(sort);
  const visibleRows = rows.slice(0, page * 6);
  const reflow = useReflowMotion<HTMLDivElement>(visibleRows.map((c) => c.kind + ":" + c.slug));
  return (
    <section
      className="map-paper place-list collection-browser"
      aria-label="Explore bin collections"
    >
      <h2 className="text-xl font-bold">Explore bins</h2>
      <div className="collection-tabs" role="group" aria-label="Collection types">
        {collectionKinds.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            className="collection-tab"
            onClick={() => {
              setKind(k);
              setQuery("");
              setPage(1);
            }}
          >
            {k === "types" ? "Bin types" : k === "cities" ? "Cities" : "Countries"}
          </button>
        ))}
      </div>
      <div className="collection-controls">
        <div className="place-search">
          <Search size={17} aria-hidden="true" />
          <input
            ref={searchInput}
            className="min-w-0 flex-1"
            aria-label="Search collections"
            placeholder="Find a collection…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
          {query && (
            <button type="button" aria-label="Clear collection search" onClick={clearSearch}>
              <X size={17} />
            </button>
          )}
        </div>
        <select
          className="collection-sort"
          aria-label="Sort collections"
          value={sort}
          onChange={(e) => {
            reflow.capture(
              sortedRows(e.target.value)
                .slice(0, 6)
                .map((c) => c.kind + ":" + c.slug),
            );
            setSort(e.target.value);
            setPage(1);
          }}
        >
          <option value="count">Most bins</option>
          <option value="name">A–Z</option>
        </select>
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {rows.length} {rows.length === 1 ? "collection" : "collections"}
      </p>
      <div className="place-results" ref={reflow.root}>
        {visibleRows.map((c) => (
          <Link
            className="place-row"
            {...warm("/collections/$kind/$slug")}
            key={c.slug}
            data-reflow-id={c.kind + ":" + c.slug}
            to="/collections/$kind/$slug"
            params={{ kind: c.kind, slug: c.slug }}
            state={{ onlybinsMapEntry: mapKey }}
          >
            <span className="place-copy">
              <strong>{c.label}</strong>
              {c.country && <small>{c.country}</small>}
            </span>
            <span className="place-total">
              {c.bins.length} {c.bins.length === 1 ? "bin" : "bins"}
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        ))}
        {!rows.length && (
          <div className="map-empty space-y-2">
            <p>
              {query.trim() ? "No matches yet. Try another search." : "No collections to show yet."}
            </p>
            {query.trim() && (
              <button type="button" className="collection-more w-full" onClick={clearSearch}>
                Clear search
              </button>
            )}
          </div>
        )}
      </div>
      {rows.length > page * 6 && (
        <button type="button" className="collection-more" onClick={() => setPage((p) => p + 1)}>
          Show more
        </button>
      )}
    </section>
  );
}
