import { useMemo, useRef, useState } from "react";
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
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getMapBins, getPublicPreviewMap, getPublicPreviewBin } from "@/lib/bin-map.functions";
import { locateBins, normalisePlace, type MapBin, type Place } from "@/lib/map-places";
import "@/components/bin-globe.css";

const isolated = import.meta.env["VITE_ONLYBINS_ISOLATED_TEST"] === "true";

type MapSearch = { bin?: string; source?: "live" };
export const Route = createFileRoute("/map")({
  validateSearch: (search): MapSearch => ({
    ...(typeof search["bin"] === "string" ? { bin: search["bin"] } : {}),
    ...(isolated && search["source"] === "live" ? { source: "live" as const } : {}),
  }),
  loaderDeps: ({ search }) => ({ live: isolated && search.source === "live" }),
  loader: ({ deps }) => (deps.live ? getPublicPreviewMap() : getMapBins()),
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
  const { bin, source } = Route.useSearch();
  const live = isolated && source === "live";
  const sample = isolated && !live && !bins.length;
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
  if (!locations.data) return <Loading label="Putting bins on the map…" />;
  return (
    <Explorer
      key={live ? "live" : "test"}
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
  initialBin,
  sample,
  live,
}: {
  atlas: Awaited<ReturnType<typeof locateBins>>;
  initialBin: string | undefined;
  sample: boolean;
  live: boolean;
}) {
  const { places, towns } = atlas;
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
      {isolated && (
        <div className="map-preview flex flex-wrap items-center gap-x-3 gap-y-2">
          <span>
            {live
              ? "Live OnlyBins · Approved bins and public profiles only. Read-only."
              : sample
                ? "Sample bins · No approved test uploads yet."
                : "Test uploads only."}
          </span>
          <Link
            to="/map"
            search={live ? {} : { source: "live" }}
            className="font-semibold underline underline-offset-4"
          >
            {live ? "Back to test map" : "View live bins (read-only)"}
          </Link>
        </div>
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
              ? single.bins.map((b) => <BinRow key={b.id} bin={b} sample={sample} live={live} />)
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
                  No pins yet. {!live && <Link to="/upload">Put a bin on the map.</Link>}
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

function BinRow({
  bin,
  sample,
  live,
}: {
  bin: MapBin & { image?: string };
  sample: boolean;
  live: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const src = sample
    ? bin.image
    : (live ? "https://onlybins.app" : "") +
      "/api/public/bin-photo/" +
      encodeURIComponent(bin.id) +
      "?size=thumbnail";
  const content = (
    <>
      {src && !failed ? (
        <img
          src={src}
          referrerPolicy="no-referrer"
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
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
  if (live)
    return (
      <>
        <button type="button" className="place-row bin-result" onClick={() => setOpen(true)}>
          {content}
          <ChevronRight size={18} />
        </button>
        {open && <ReadOnlyBin id={bin.id} close={() => setOpen(false)} />}
      </>
    );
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

function ReadOnlyBin({ id, close }: { id: string; close: () => void }) {
  const details = useQuery({
    queryKey: ["public-preview-bin", id],
    queryFn: () => getPublicPreviewBin({ data: id }),
    gcTime: 0,
    retry: 1,
  });
  const bin = details.data;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl">
        <DialogTitle className="break-words pr-5 text-xl">
          {bin?.title ?? "Bin preview"}
        </DialogTitle>
        <DialogDescription>OnlyBins · Read-only preview</DialogDescription>
        {details.isPending ? (
          <Loading />
        ) : details.isError ? (
          <ErrorState message="We couldn’t load this bin." onRetry={() => void details.refetch()} />
        ) : bin ? (
          <>
            <img
              className="max-h-[46dvh] w-full rounded-xl object-contain"
              referrerPolicy="no-referrer"
              src={"https://onlybins.app/api/public/bin-photo/" + encodeURIComponent(bin.id)}
              alt={bin.title}
            />
            <div className="space-y-1 break-words text-sm">
              {bin.username && <p className="font-semibold">@{bin.username}</p>}
              <p>
                {bin.city}, {bin.country} · {categoryLabel(bin.category)}
              </p>
              {bin.caption && <p>{bin.caption}</p>}
            </div>
          </>
        ) : (
          <p>This bin is no longer public.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
