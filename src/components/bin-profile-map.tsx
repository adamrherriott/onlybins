import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Heart, MapPin, Trash2, ArrowRight } from "lucide-react";
import MapView from "ol/Map";
import View from "ol/View";
import { fromLonLat } from "ol/proj";
import MVT from "ol/format/MVT";
import VectorTileSource from "ol/source/VectorTile";
import VectorTileLayer from "ol/layer/VectorTile";
import { localLayers, localStyle } from "@/lib/local-map-style";
import { mapColours } from "@/lib/map-colours";
import { getMapBins } from "@/lib/bin-map.functions";
import { locateBins, type Point } from "@/lib/map-places";
import "ol/ol.css";

const tileUrl =
  import.meta.env["VITE_ONLYBINS_VECTOR_TILES"] ||
  "https://vector.openstreetmap.org/shortbread_v1/{z}/{x}/{y}.mvt";

export default function BinProfileMap({ id }: { id: string }) {
  const location = useQuery({
    queryKey: ["bin-profile-location", id],
    enabled: typeof window !== "undefined",
    staleTime: 60000,
    retry: 1,
    queryFn: async () => {
      const bins = await getMapBins();
      const bin = bins.find((item) => item.id === id);
      if (!bin) return null;

      const { places } = await locateBins([bin]);
      const place = places[0];
      if (!place) return null;

      return {
        name: place.name,
        country: place.country,
        centre: bin.pin ?? place.coordinates,
        pinned: !!bin.pin,
      };
    },
  });

  if (!location.data) return null;

  const { name, country, centre, pinned } = location.data;

  return (
    <section className="mt-6 min-w-0" aria-label="Bin location">
      <h2 className="mb-3 flex items-center gap-2 text-xl">
        <MapPin size={19} />
        Location
      </h2>

      <Link
        to="/map"
        search={{ bin: id, view: "local" }}
        className="block overflow-hidden rounded-2xl border border-border"
        aria-label={`Explore ${name} on the OnlyBins map`}
      >
        <MapPreview
          key={`${centre.join(",")}:${pinned}`}
          centre={centre}
          pinned={pinned}
        />

        <div className="flex items-center justify-between gap-3 bg-card px-4 py-3">
          <div className="min-w-0">
            <p className="break-words text-sm font-medium">
              {name}, {country}
            </p>
            <p className="text-xs text-muted-foreground">
              {pinned ? "Approximate location" : "Town-level location"}
            </p>
          </div>
          <ArrowRight size={18} className="shrink-0 text-primary" />
        </div>
      </Link>

      <p className="mt-2 text-right text-xs text-muted-foreground">
        ©{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          OpenStreetMap contributors
        </a>
      </p>
    </section>
  );
}

function MapPreview({
  centre,
  pinned,
}: {
  centre: Point;
  pinned: boolean;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!surface.current) return;

    let alive = true;

    const tiles = new VectorTileSource({
      url: tileUrl,
      format: new MVT({ layers: localLayers }),
      tileSize: 512,
      maxZoom: 14,
      wrapX: false,
    });

    const map = new MapView({
      target: surface.current,
      controls: [],
      interactions: [],
      layers: [
        new VectorTileLayer({
          source: tiles,
          preload: 0,
          style: (feature, resolution) =>
            localStyle(feature, resolution),
          declutter: true,
        }),
      ],
      view: new View({
        center: fromLonLat(centre),
        zoom: pinned ? 13 : 11,
        enableRotation: false,
      }),
    });

    tiles.on("tileloadend", () => {
      if (alive) {
        setLoaded(true);
        setFailed(false);
      }
    });

    const timeout = window.setTimeout(() => {
      if (alive) setFailed(true);
    }, 22000);

    return () => {
      alive = false;
      window.clearTimeout(timeout);
      map.dispose();
      tiles.dispose();
    };
  }, [centre, pinned]);

  return (
    <div
      className="relative h-44 overflow-hidden sm:h-52"
      style={{ backgroundColor: mapColours.land }}
      aria-hidden="true"
    >
      <div
        ref={surface}
        className="pointer-events-none absolute inset-0"
      />

      {loaded ? (
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full rounded-br-none border-2 border-white text-white shadow-md"
            style={{
              backgroundColor: "#431132",
              transform: "rotate(45deg)",
            }}
          >
            <Trash2
              size={20}
              style={{ transform: "rotate(-45deg)" }}
            />
          </div>
          <Heart
            size={15}
            fill="#ff709c"
            className="absolute -right-1 -top-1 text-[#431132]"
          />
        </div>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          {failed ? "Explore on the world map" : "Finding this bin…"}
        </div>
      )}
    </div>
  );
}
