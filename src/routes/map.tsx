import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  MapPin,
  Search,
  Shuffle,
  Trash2,
  X,
} from "lucide-react";
import { ErrorState, Loading, PageHeading } from "@/components/onlybins";
import { Button } from "@/components/ui/button";
import { BinGlobe } from "@/components/bin-globe";
import { categoryLabel, friendlyError, pageHead } from "@/lib/bins";
import { getMapBins } from "@/lib/bin-map.functions";
import { locateBins, normalisePlace, type MapBin, type Place } from "@/lib/map-places";
import "@/components/bin-globe.css";

const LocationEditor = lazy(() => import("@/components/location-editor"));

type MapSearch = { bin?: string };
export const Route = createFileRoute("/map")({
  validateSearch: (search): MapSearch =>
    typeof search["bin"] === "string" ? { bin: search["bin"] } : {},
  loader: () => getMapBins(),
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
  const { bin } = Route.useSearch();
  const sample = import.meta.env["VITE_ONLYBINS_ISOLATED_TEST"] === "true" && !bins.length;
  const locations = useQuery({
    queryKey: ["map-places", sample, bins],
    queryFn: async () => locateBins(sample ? (await import("@/lib/map-samples")).sampleBins : bins),
    enabled: typeof window !== "undefined",
    staleTime: Infinity,
    retry: 1,
  });
  if (locations.isError)
    return (
      <ErrorState message="We couldn’t load the map." onRetry={() => void locations.refetch()} />
    );
  if (!locations.data) return <Loading label="Putting bins on the map…" />;
  return <Explorer atlas={locations.data} initialBin={bin} sample={sample} />;
}

function countBins(n: number) {
  return n + (n === 1 ? " bin" : " bins");
}

function Explorer({
  atlas,
  initialBin,
  sample,
}: {
  atlas: Awaited<ReturnType<typeof locateBins>>;
  initialBin: string | undefined;
  sample: boolean;
}) {
  const [demo, setDemo] = useState<typeof atlas | null>(null);
  const [editing, setEditing] = useState<MapBin | null>(null);
  const { places, towns } = sample && demo ? demo : atlas;
  const [query, setQuery] = useState("");
  const [keys, setKeys] = useState(() =>
    places.filter((p) => p.bins.some((b) => b.id === initialBin)).map((p) => p.key),
  );
  const selected = useMemo(() => places.filter((p) => keys.includes(p.key)), [keys, places]);
  const single = selected.length === 1 ? selected[0] : undefined;
  const globe = useRef<HTMLDivElement>(null);
  const search = normalisePlace(query);
  const visible = useMemo(() => {
    if (!search) return places;
    return places.filter((p) =>
      normalisePlace(
        [p.name, p.country, ...p.bins.flatMap((b) => [b.city, b.country, b.title])].join(" "),
      ).includes(search),
    );
  }, [search, places]);
  const results = selected.length ? selected : visible;
  const total = results.reduce((sum, p) => sum + p.bins.length, 0);
  const countries = new Set(results.map((p) => p.country)).size;

  function select(next: Place[]) {
    setKeys(next.map((p) => p.key));
    if (next.length) setQuery("");
    if (globe.current && window.matchMedia("(max-width: 799px)").matches) {
      if (next.length || globe.current.getBoundingClientRect().top < -8)
        globe.current.scrollIntoView({ block: "start" });
    }
  }
  function surprise() {
    const other = places.filter((p) => p !== single);
    const pool = other.length ? other : places;
    if (pool.length) select([pool[Math.floor(Math.random() * pool.length)]!]);
  }
  return (
    <>
      <div className="map-heading">
        <PageHeading title="World map" subtitle="Find hot bins in your area. Or someone else’s." />
        <Button className="rounded-full" disabled={!places.length} onClick={surprise}>
          <Shuffle /> Surprise me
        </Button>
      </div>
      {sample && (
        <div className="map-preview flex flex-wrap items-center gap-x-3 gap-y-2">
          <span>Sample bins only. Edits reset on refresh.</span>
          <Button
            variant="outline"
            className="rounded-full"
            onClick={() =>
              setEditing(
                single?.bins[0] ??
                  places.find((p) => p.name === "Amsterdam")?.bins[0] ??
                  places[0]?.bins[0] ??
                  null,
              )
            }
          >
            <MapPin /> Try editing a pin
          </Button>
        </div>
      )}
      {sample && editing && (
        <Suspense fallback={<Loading label="Opening location editor…" />}>
          <LocationEditor
            initial={editing}
            title={editing.title}
            mode="sample"
            onClose={() => setEditing(null)}
            onSave={async (location) => {
              const next = await locateBins(
                places
                  .flatMap((p) => p.bins)
                  .map((b) => (b.id === editing.id ? { ...b, ...location } : b)),
              );
              const group = next.places.find((p) => p.bins.some((b) => b.id === editing.id));
              if (!group) throw new Error("Choose a place with a map pin.");
              setDemo(next);
              select([group]);
            }}
          />
        </Suspense>
      )}
      <div ref={globe} className="bin-atlas">
        <BinGlobe towns={towns} places={visible} selected={selected} onSelect={select} />
        <section className="place-panel" aria-label="Explore bins by location">
          <div className="place-top">
            {selected.length > 0 && (
              <button className="all-places" onClick={() => select([])}>
                <ArrowLeft size={16} /> All places
              </button>
            )}
            <div aria-live="polite">
              <h2>
                {single ? single.name : selected.length ? "Around this pin" : "Explore by place"}
              </h2>
              <p>
                {single ? single.country + " · " : ""}
                {countBins(total)}
                {!single && " · " + countries + (countries === 1 ? " country" : " countries")}
              </p>
            </div>
            {!selected.length && places.length > 0 && (
              <div className="place-search">
                <Search size={17} />
                <input
                  aria-label="Search bins, towns or countries"
                  placeholder="Search places or bins"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && visible.length === 1) select(visible);
                  }}
                />
                {query && (
                  <button aria-label="Clear search" onClick={() => setQuery("")}>
                    <X size={17} />
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="place-results" key={keys.join("|") + "-" + search}>
            {single
              ? single.bins.map((b) => <BinRow key={b.id} bin={b} sample={sample} />)
              : results.map((place) => (
                  <button className="place-row" key={place.key} onClick={() => select([place])}>
                    <span className="place-marker">
                      <MapPin size={19} />
                    </span>
                    <span className="place-copy">
                      <strong>{place.name}</strong>
                      <small>{place.country}</small>
                    </span>
                    <span className="place-total">{countBins(place.bins.length)}</span>
                    <ChevronRight size={17} />
                  </button>
                ))}
            {!results.length &&
              (search ? (
                <p className="map-empty">No matches. Try another town or country.</p>
              ) : (
                <div className="map-empty">
                  No pins yet. <Link to="/upload">Put a bin on the map.</Link>
                </div>
              ))}
          </div>
          <p className="place-note">
            <MapPin size={15} /> Pins show approximate locations.
          </p>
        </section>
      </div>
      <p className="map-credit">
        Map data from <a href="https://www.naturalearthdata.com/">Natural Earth</a> and{" "}
        <a href="https://www.geonames.org/">GeoNames</a> via{" "}
        <a href="https://github.com/lutangar/cities.json">cities.json</a> (rounded coordinates,{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
      </p>
    </>
  );
}

function BinRow({ bin, sample }: { bin: MapBin & { image?: string }; sample: boolean }) {
  const [failed, setFailed] = useState(false);
  const src = sample
    ? bin.image
    : "/api/public/bin-photo/" + encodeURIComponent(bin.id) + "?size=thumbnail";
  const content = (
    <>
      {src && !failed ? (
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      ) : (
        <span className="place-marker">
          <Trash2 />
        </span>
      )}
      <span className="place-copy">
        <strong>{bin.title}</strong>
        <small>{sample ? "Sample bin" : categoryLabel(bin.category)}</small>
      </span>
    </>
  );
  if (sample) return <div className="place-row bin-result">{content}</div>;
  return (
    <Link
      className="place-row bin-result"
      to="/bin/$id"
      params={{ id: bin.id }}
      search={{ from: "map" }}
    >
      {content}
      <ArrowUpRight size={18} />
    </Link>
  );
}
