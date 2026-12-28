import { PhotoImage } from "@/components/photo-image";
import { useBrowseState } from "@/lib/use-browse-state";
import { CollectionBrowser } from "@/components/bin-collections";
import { initialCollectionBrowserState, type CollectionBrowserState } from "@/lib/bin-collections";
import { BinProfileLink } from "@/components/bin-profile-link";
import {
  lazy,
  startTransition,
  Suspense,
  useMemo,
  useCallback,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  Heart,
  Earth,
  Map as StreetMap,
  Trash2,
  X,
} from "lucide-react";
import { ErrorState, Loading, PageHeading } from "@/components/onlybins";
import { BinGlobe, GlobeBackdrop } from "@/components/bin-globe";
import { useMapFocus } from "@/hooks/use-map-focus";
import { categoryLabel, friendlyError, pageHead } from "@/lib/bins";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  getMapBins,
  getPublicPreviewMap,
  getMapBin,
  getPassportMap,
} from "@/lib/bin-map.functions";
import {
  locateBins,
  searchMap,
  matchingBinId,
  normalisePlace,
  type ListedPlace,
  type MapBin,
  type Place,
} from "@/lib/map-places";
import type { Camera } from "@/lib/globe";
import "@/components/bin-globe.css";

const LocalMap = lazy(() => import("@/components/local-map"));
const isolated = import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true";

type MapSearch = { bin?: string; source?: "live"; view?: "local"; passport?: string };
export const Route = createFileRoute("/map")({
  validateSearch: (search): MapSearch => ({
    ...(search["view"] === "local" ? { view: "local" as const } : {}),
    ...(typeof search["bin"] === "string" ? { bin: search["bin"] } : {}),
    ...(typeof search["passport"] === "string" && /^[a-z0-9_]{3,30}$/.test(search["passport"])
      ? { passport: search["passport"] }
      : {}),
    ...(isolated && search["source"] === "live" && !search["passport"]
      ? { source: "live" as const }
      : {}),
  }),
  loaderDeps: ({ search }) => ({
    live: isolated && search.source === "live",
    passport: search.passport,
  }),
  loader: ({ deps }) =>
    deps.passport
      ? getPassportMap({ data: { username: deps.passport } })
      : deps.live
        ? getPublicPreviewMap()
        : getMapBins(),
  head: () =>
    pageHead(
      "World map",
      "Spin the OnlyBins globe, explore bin photos by city and country and meet the bins our community has spotted around the world.",
      { path: "/map" },
    ),
  pendingComponent: () => <Loading label="Finding bins around the world…" />,
  errorComponent: MapError,
  component: WorldMap,
});

function MapError({ error }: ErrorComponentProps) {
  const router = useRouter();
  return <ErrorState message={friendlyError(error)} onRetry={() => void router.invalidate()} />;
}

function WorldMap() {
  const bins = Route.useLoaderData();
  const [collectionState, setCollectionState] = useBrowseState(initialCollectionBrowserState);
  const { bin, source, passport } = Route.useSearch();
  const live = isolated && source === "live";
  const sample = isolated && !live && !passport && !bins.length;
  const locations = useQuery({
    queryKey: ["map-places", live, sample, bins],
    queryFn: async () => locateBins(sample ? (await import("@/lib/map-samples")).sampleBins : bins),
    enabled: typeof window !== "undefined",
    staleTime: Infinity,
    retry: 1,
  });
  if (locations.isError)
    return (
      <ErrorState message="We couldn’t load the map." onRetry={() => void locations.refetch()} />
    );
  if (!locations.data)
    return (
      <>
        <Loading label="Putting bins on the map…" />
        {!passport && !live && !sample && (
          <CollectionBrowser bins={bins} state={collectionState} setState={setCollectionState} />
        )}
      </>
    );
  return (
    <Explorer
      key={passport ?? (live ? "live" : "test")}
      catalogue={!passport && !live && !sample ? bins : undefined}
      collectionState={collectionState}
      setCollectionState={setCollectionState}
      atlas={locations.data}
      initialBin={bin}
      sample={sample}
      live={live}
    />
  );
}

function countBins(n: number) {
  return n + (n === 1 ? " bin" : " bins");
}

function Explorer({
  atlas,
  catalogue,
  collectionState,
  setCollectionState,
  initialBin,
  sample,
  live,
}: {
  atlas: Awaited<ReturnType<typeof locateBins>>;
  catalogue?: MapBin[] | undefined;
  collectionState: CollectionBrowserState;
  setCollectionState: Dispatch<SetStateAction<CollectionBrowserState>>;
  initialBin: string | undefined;
  sample: boolean;
  live: boolean;
}) {
  const { places, towns, unmapped } = atlas;
  const mapFocus = useMapFocus();
  const { view, passport } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [{ local, entry }, setMap] = useState<{ local: boolean; entry?: Camera }>({
    local: view === "local" && places.length > 0,
  });
  const [query, setQuery] = useState<string | null>(null);
  const [keys, setKeys] = useState(() =>
    places.filter((p) => p.bins.some((b) => b.id === initialBin)).map((p) => p.key),
  );
  const [binId, setBinId] = useState(initialBin);
  const selected = useMemo(() => places.filter((p) => keys.includes(p.key)), [keys, places]);
  const globe = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  function clearSearch() {
    setQuery("");
    searchInput.current?.focus();
  }
  const search = normalisePlace(query ?? "");
  const { visible, rows, single, unpinned } = useMemo(
    () => searchMap(places, search, unmapped),
    [search, places, unmapped],
  );

  // Suggest different countries after a visitor chooses a location.
  const shortcuts = useMemo(() => {
    const first = sample
      ? places.find((p) => p.bins.some((b) => "image" in b && b.image))
      : places.find((p) => p.key === "GB:london");
    const picks = first ? [first] : [];
    for (const p of places) {
      if (!picks.some((other) => other.country === p.country)) picks.push(p);
      if (picks.length === 3) break;
    }
    return [...picks, ...places.filter((p) => !picks.includes(p))].slice(0, 3);
  }, [places, sample]);
  const featured = query === null && selected.length === 1 ? selected[0] : undefined;
  const cardPlace =
    featured ??
    (query === null && !selected.length && binId
      ? unmapped.find((p) => p.bins[0].id === binId)
      : undefined);
  const current = featured?.bins.find((b) => b.id === binId) ?? featured?.bins[0];
  const results = selected.length > 1 ? selected : visible;
  const options = selected.length > 1 ? selected.map((place) => ({ place, bin: undefined })) : rows;
  const total = results.reduce((sum, p) => sum + p.bins.length, 0);
  const countries = new Set(results.map((p) => p.country)).size;
  const stats =
    unpinned && selected.length < 2
      ? countBins(total + unpinned) + " · " + unpinned + " without a map pin"
      : countBins(total) + " · " + countries + (countries === 1 ? " country" : " countries");

  function rememberMapBin(id?: string, localView = local) {
    if (sample || live) return;
    // Replace, rather than add, a history entry so Back returns to the selected bin.
    void navigate({
      search: (previous) => {
        const { bin: _bin, view: _view, ...rest } = previous;
        return {
          ...rest,
          ...(id ? { bin: id } : {}),
          ...(localView ? { view: "local" as const } : {}),
        };
      },
      replace: true,
      resetScroll: false,
    });
  }

  function select(next: Place[], id?: string) {
    setMap({ local });
    setKeys(next.map((p) => p.key));
    const chosen = id ?? matchingBinId(next[0]?.bins ?? [], search);
    setBinId(chosen);
    rememberMapBin(next.length === 1 ? (chosen ?? next[0]?.bins[0]?.id) : undefined);
    setQuery(null);
    if (globe.current && window.matchMedia("(max-width: 799px)").matches) {
      if (next.length || globe.current.getBoundingClientRect().top < -8)
        globe.current.scrollIntoView({ block: "start" });
    }
  }

  function openResult(place: ListedPlace, bin?: MapBin) {
    if (place.coordinates) return select([place], bin?.id);
    // Show the same card and profile link without zooming to an unrelated place.
    const id = place.bins[0].id;
    setMap({ local: false });
    setKeys([]);
    setBinId(id);
    setQuery(null);
    rememberMapBin(id, false);
    if (window.matchMedia("(max-width: 799px)").matches)
      panel.current?.scrollIntoView({ block: "start" });
  }

  function browse() {
    rememberMapBin();
    setKeys([]);
    setQuery("");
    if (window.matchMedia("(max-width: 799px)").matches)
      panel.current?.scrollIntoView({ block: "start" });
  }

  function surprise() {
    const other = places.filter((p) => p !== featured);
    const pool = other.length ? other : places;
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (!next) return;
    const current = binId ?? featured?.bins[0]?.id;
    const choices = next.bins.filter((b) => b.id !== current);
    select([next], choices[Math.floor(Math.random() * choices.length)]?.id);
  }

  return (
    <>
      <div className="map-heading">
        <PageHeading
          title={passport ? `@${passport}’s bin map` : "World of bins"}
          subtitle={
            passport
              ? "Public, approved bin spots from this passport."
              : "Find hot bins in your area. Or someone else’s."
          }
        />
        <button
          type="button"
          className="map-action find-crush"
          disabled={!places.length}
          onClick={surprise}
        >
          <Heart aria-hidden="true" /> Blind Date
        </button>
      </div>
      {passport && (
        <div className="mb-3 flex flex-wrap gap-2">
          <Link className="underline" to="/profile/$username" params={{ username: passport }}>
            View passport
          </Link>
          <span aria-hidden="true">·</span>
          <Link className="underline" to="/map" search={{}}>
            Explore all bins
          </Link>
        </div>
      )}
      {isolated && (
        <div className="map-preview">
          <span>
            {live
              ? "Approved bins and public profiles only · Read-only"
              : sample
                ? "Sample bins · No approved test uploads yet"
                : "Test uploads only"}
          </span>
        </div>
      )}
      <div ref={globe} className="bin-atlas">
        <div className="map-views" {...mapFocus}>
          <Suspense
            fallback={
              <div className="globe-stage">
                <Loading label="Opening local map…" />
              </div>
            }
          >
            {local ? (
              <LocalMap
                place={featured}
                pin={current?.pin ?? null}
                initialView={entry}
                backdrop={entry && <GlobeBackdrop view={entry} />}
                onGlobe={(entry) => setMap({ local: false, entry })}
                catalogue={{
                  places: visible,
                  current: current?.id,
                  select: ({ place, bin }) => select([place], bin.id),
                }}
              />
            ) : (
              <BinGlobe
                towns={towns}
                places={visible}
                selected={selected}
                featured={featured}
                initialView={entry}
                onLocal={(entry) => startTransition(() => setMap({ local: true, entry }))}
                onSelect={select}
              />
            )}
          </Suspense>
          {(featured || local) && (
            <button type="button" className="switch-view" onClick={() => setMap({ local: !local })}>
              {local ? (
                <>
                  <Earth size={17} />
                  Globe
                </>
              ) : (
                <>
                  <StreetMap size={17} />
                  Local map
                </>
              )}
            </button>
          )}
        </div>
        <section ref={panel} className="place-panel" aria-label="Explore bins by location">
          {cardPlace ? (
            <>
              <BinCard
                place={cardPlace}
                binId={binId}
                onChange={(id) => {
                  setMap({ local });
                  setBinId(id);
                  rememberMapBin(id);
                }}
                sample={sample}
                live={live}
              />
              <div className="map-shortcuts map-paper">
                <div className="place-top">
                  <h2>Explore by place</h2>
                  <span>{stats}</span>
                </div>
                <div className="place-chips">
                  <button
                    type="button"
                    onClick={browse}
                    title="Search all places and bins"
                    aria-label="Search all places and bins"
                  >
                    <Search size={20} />
                  </button>
                  {shortcuts.map((p) => (
                    <button
                      key={p.key}
                      title={p.name + ", " + p.country}
                      onClick={() => select([p])}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : catalogue && !selected.length && query === null ? (
            <>
              <CollectionBrowser
                bins={catalogue}
                state={collectionState}
                setState={setCollectionState}
              />
              <button type="button" className="map-action" onClick={browse}>
                Search by bin name or place
              </button>
            </>
          ) : (
            <div className="map-paper place-list">
              <div className="place-top">
                <div aria-live="polite">
                  <h2>
                    {selected.length
                      ? "Around this pin"
                      : search
                        ? "Search results"
                        : "Explore by place"}
                  </h2>
                  <p>{stats}</p>
                </div>
                {(selected.length > 0 || query !== null) && (
                  <button
                    type="button"
                    className="place-close"
                    onClick={() => select([])}
                    aria-label="Back to globe"
                  >
                    <X size={19} />
                  </button>
                )}
              </div>
              {selected.length > 1 ? (
                <button className="all-places" onClick={browse}>
                  <ArrowLeft size={16} /> All places
                </button>
              ) : (
                (places.length > 0 || unmapped.length > 0) && (
                  <div className="place-search">
                    <Search size={17} />
                    <input
                      ref={searchInput}
                      autoFocus={query !== null}
                      aria-label="Search bins, towns or countries"
                      placeholder="Search places or bins"
                      value={query ?? ""}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && single) openResult(single.place, single.bin);
                        if (e.key === "Escape") select([]);
                      }}
                    />
                    {query && (
                      <button aria-label="Clear search" onClick={clearSearch}>
                        <X size={17} />
                      </button>
                    )}
                  </div>
                )
              )}
              <div className="place-results" key={keys.join("|") + "-" + search}>
                {options.map(({ place, bin }) => (
                  <button
                    className="place-row"
                    key={bin ? "bin:" + bin.id : place.key}
                    onClick={() => openResult(place, bin)}
                  >
                    <span className="place-marker" aria-hidden="true">
                      {bin ? <Trash2 size={19} /> : <MapPin size={19} />}
                    </span>
                    <span className="place-copy">
                      <strong>{bin ? bin.title : place.name}</strong>
                      <small>
                        {bin ? place.name + ", " + place.country : place.country}
                        {!place.coordinates && " · No map pin"}
                      </small>
                    </span>
                    {!bin && <span className="place-total">{countBins(place.bins.length)}</span>}
                    <ChevronRight size={17} />
                  </button>
                ))}
                {!options.length &&
                  (search ? (
                    <div className="map-empty space-y-2">
                      <p>
                        Nothing worth taking out here. No matches — try another town or country.
                      </p>
                      <button
                        type="button"
                        className="collection-more w-full"
                        onClick={clearSearch}
                      >
                        Clear search
                      </button>
                    </div>
                  ) : (
                    <div className="map-empty">
                      No pins yet. {!live && <Link to="/upload">Put a bin on the map.</Link>}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </section>
      </div>
      <p className="map-credit">
        Zoom in for local roads and pins. Zoom out for the globe. Photo pins are approximate. Map
        data from <a href="https://www.naturalearthdata.com/">Natural Earth</a> and{" "}
        <a href="https://www.geonames.org/">GeoNames</a> via{" "}
        <a href="https://github.com/lutangar/cities.json">cities.json</a> (rounded coordinates,{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
      </p>
    </>
  );
}

function BinCard({
  place,
  binId,
  onChange,
  sample,
  live,
}: {
  place: ListedPlace;
  binId: string | undefined;
  onChange: (id: string) => void;
  sample: boolean;
  live: boolean;
}) {
  const bins = place.bins;
  const index = Math.max(
    0,
    bins.findIndex((bin) => bin.id === binId),
  );
  const bin = bins[index]!;
  const step = (by: number) => onChange(bins[(index + by + bins.length) % bins.length]!.id);
  return (
    <article className="map-paper map-card">
      <div className="place-top">
        <div>
          <h2>{place.name}</h2>
          <p>{place.country}</p>
        </div>
        {bins.length > 1 && (
          <div className="bin-pages">
            <button type="button" aria-label="Previous bin" onClick={() => step(-1)}>
              <ChevronLeft size={18} />
            </button>
            <span>
              {index + 1} / {bins.length}
            </span>
            <button type="button" aria-label="Next bin" onClick={() => step(1)}>
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>
      <BinPhoto key={bin.id} bin={bin} place={place} live={live} sample={sample} />
    </article>
  );
}

function BinPhoto({
  bin,
  place,
  live,
  sample,
}: {
  bin: MapBin & { image?: string | undefined };
  place: ListedPlace;
  live: boolean;
  sample: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const markUnavailable = useCallback(() => setFailed(true), []);
  const details = useQuery({
    queryKey: ["map-bin", live, bin.id],
    queryFn: () => getMapBin({ data: { id: bin.id, preview: live } }),
    enabled: !sample,
    gcTime: 0,
    retry: 1,
  });
  const info = details.data;
  const unavailable = info === null;
  const title = unavailable ? "This bin has moved on" : (info?.title ?? bin.title);
  const src = sample ? bin.image : "/api/public/bin-photo/" + encodeURIComponent(bin.id);
  const meet = (
    <>
      Meet this bin <ArrowRight size={21} aria-hidden="true" />
    </>
  );
  return (
    <>
      <div className="bin-portrait" data-linked-bin={bin.id} data-linked-source="map">
        {!unavailable && src && !failed ? (
          <PhotoImage
            src={sample ? src : src + "?size=thumbnail"}
            referrerPolicy="no-referrer"
            alt={title}
            decoding="async"
            onUnavailable={markUnavailable}
          />
        ) : (
          <div className="bin-placeholder">
            <Trash2 size={52} />
            {sample ? "Sample bin" : "Photo unavailable"}
            {failed && !unavailable && src && (
              <button
                type="button"
                className="collection-more px-3"
                onClick={() => setFailed(false)}
              >
                Retry photo
              </button>
            )}
          </div>
        )}
      </div>
      <div className="bin-credit" aria-live="polite" aria-atomic="true">
        <h3>{title}</h3>
        <div>
          <span className="maker-icon">
            <Trash2 size={21} />
          </span>
          <div>
            <strong>
              {info?.username
                ? "@" + info.username
                : sample
                  ? "Sample bin"
                  : categoryLabel(bin.category)}
            </strong>
            <p>
              <MapPin size={14} /> {place.name}, {place.country} ·{" "}
              {!place.coordinates ? "No map pin" : bin.pin ? "Pinned" : "Town only"}
            </p>
          </div>
        </div>
      </div>
      {unavailable ? (
        <button className="map-action" onClick={() => window.location.reload()}>
          Refresh map
        </button>
      ) : sample || live ? (
        <button className="map-action meet-bin" onClick={() => setOpen(true)}>
          {meet}
        </button>
      ) : (
        <BinProfileLink
          source="map"
          className="map-action meet-bin"
          to="/bin/$id"
          params={{ id: bin.id }}
          search={{ from: "map" }}
        >
          {meet}
        </BinProfileLink>
      )}
      {open && (
        <Dialog open onOpenChange={setOpen}>
          <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl">
            <DialogTitle className="break-words pr-5 text-xl">{title}</DialogTitle>
            <DialogDescription>
              {sample ? "OnlyBins · Sample bin" : "OnlyBins · Read-only preview"}
            </DialogDescription>
            {live && details.isPending ? (
              <Loading />
            ) : details.isError ? (
              <ErrorState
                message="We couldn’t load this bin."
                onRetry={() => void details.refetch()}
              />
            ) : (
              !unavailable && (
                <>
                  {src && (
                    <img
                      className="max-h-[46dvh] w-full rounded-xl object-contain"
                      referrerPolicy="no-referrer"
                      src={src}
                      alt={title}
                    />
                  )}
                  <div className="space-y-1 break-words text-sm">
                    {info?.username && <p className="font-semibold">@{info.username}</p>}
                    <p>
                      {info?.city ?? place.name}, {info?.country ?? place.country} ·{" "}
                      {categoryLabel(bin.category)}
                    </p>
                    {info?.caption && <p>{info.caption}</p>}
                  </div>
                </>
              )
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
