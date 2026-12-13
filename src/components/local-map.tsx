import { useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Heart, LocateFixed, Minus, Plus, RotateCcw, Trash2 } from "lucide-react";
import MapView from "ol/Map";
import View from "ol/View";
import { fromLonLat, toLonLat } from "ol/proj";
import { defaults } from "ol/interaction/defaults";
import MVT from "ol/format/MVT";
import VectorTileSource from "ol/source/VectorTile";
import VectorTileLayer from "ol/layer/VectorTile";
import { localLayers, localStyle } from "@/lib/local-map-style";
import { mapColours } from "@/lib/map-colours";
import type { MapBin, Place, Point } from "@/lib/map-places";
import { publicPin } from "@/lib/map-pins";
import { enterGlobe, returnToGlobeZoom, type Camera } from "@/lib/globe";
import "ol/ol.css";
import "./local-map.css";

const url =
  import.meta.env["VITE_ONLYBINS_VECTOR_TILES"] ||
  "https://vector.openstreetmap.org/shortbread_v1/{z}/{x}/{y}.mvt";
const maxZoom = 18;

type Item = { place: Place; bin: MapBin };
type Props = {
  place: Place | undefined;
  pin: Point | null;
  initialView?: Camera | undefined;
  backdrop?: ReactNode;
  onGlobe?: (view: Camera) => void;
} & (
  | { onPick: (point: Point) => void; catalogue?: never }
  | {
      onPick?: never;
      catalogue: { places: Place[]; current: string | undefined; select: (item: Item) => void };
    }
);
type Marker = { x: number; y: number; items: Item[]; active: boolean; approximate: boolean };

function longitudeLatitude(coordinate: number[]) {
  const [lon, lat] = toLonLat(coordinate);
  return publicPin.parse([lon, Math.max(-85.05112, Math.min(85.05112, lat!))]);
}

export default function LocalMap({
  place,
  pin,
  onPick,
  catalogue,
  initialView,
  onGlobe,
  backdrop,
}: Props) {
  const surface = useRef<HTMLDivElement>(null);
  const map = useRef<MapView | null>(null);
  const [viewport, setViewport] = useState<HTMLElement>();
  const [marks, setMarks] = useState<Marker[]>([]);
  const [zoom, setZoom] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showBackdrop, setShowBackdrop] = useState(!!backdrop);
  const [failed, setFailed] = useState(false);
  const [revision, retry] = useState(0);
  const [drag, setDrag] = useState<Point | null>(null);
  const dragStart = useRef<Point | null>(null);
  const markerPress = useRef<Point | null>(null);
  const picker = useRef(onPick);
  picker.current = onPick;
  const exit = useRef(onGlobe);
  exit.current = onGlobe;
  const minZoom = onGlobe ? returnToGlobeZoom : initialView ? 2 : 9;

  const current = catalogue?.current;
  const town = useRef<{ name: string; centre: number[] } | undefined>(undefined);
  const showTown = !!catalogue && place?.bins.some((b) => !b.pin);
  useEffect(() => {
    town.current =
      showTown && place ? { name: place.name, centre: fromLonLat(place.coordinates) } : undefined;
    map.current?.getLayers().item(0)?.changed();
  }, [showTown, place]);
  const places = catalogue?.places;
  const locations = useMemo(() => {
    if (!places)
      return pin
        ? [{ coordinate: fromLonLat(pin), items: [] as Item[], active: true, approximate: false }]
        : [];
    const entries = places.flatMap((p) =>
      p.bins.map((bin) => {
        return {
          coordinate: fromLonLat(bin.pin ?? p.coordinates),
          items: [{ bin, place: p }],
          active: bin.id === current,
          approximate: !bin.pin,
        };
      }),
    );
    // Keep the catalogue order cyclic, even when several bins share one spot.
    const start = entries.findIndex((entry) => entry.active);
    return start > 0 ? [...entries.slice(start), ...entries.slice(0, start)] : entries;
  }, [places, current, pin]);

  const centre = pin ?? place?.coordinates;
  const home = useRef<Camera>(initialView ?? { centre: centre ?? [0, 0], zoom: pin ? 16 : 13 });
  useEffect(() => {
    const tiles = new VectorTileSource({
      url,
      format: new MVT({ layers: localLayers }),
      tileSize: 512,
      maxZoom: 14,
      wrapX: false,
    });
    const instance = new MapView({
      target: surface.current!,
      controls: [],
      interactions: defaults({
        pinchRotate: false,
        altShiftDragRotate: false,
        shiftDragZoom: false,
      }),
      layers: [
        new VectorTileLayer({
          source: tiles,
          preload: 0,
          style: (feature, resolution) => localStyle(feature, resolution, town.current),
          declutter: true,
        }),
      ],
      view: new View({
        center: fromLonLat(home.current.centre),
        zoom: home.current.zoom,
        minZoom,
        maxZoom,
        enableRotation: false,
        showFullExtent: true,
      }),
    });
    map.current = instance;
    setViewport(instance.getViewport());
    if (exit.current) {
      // A static coastline is valid only until the first pan or zoom.
      instance.once(["movestart", "rendercomplete"], () => setShowBackdrop(false));
      instance.on("moveend", () => {
        const view = instance.getView();
        const zoom = view.getZoom();
        const size = instance.getSize();
        if (!size || zoom === undefined || zoom > returnToGlobeZoom + 0.001) return;
        const centre = longitudeLatitude(view.getCenter()!);
        exit.current?.(enterGlobe({ centre, zoom }, { width: size[0]!, height: size[1]! }));
      });
    }
    let alive = true;
    let hasData = false;
    setFailed(false);
    setLoading(true);
    const timeout = window.setTimeout(() => {
      if (!hasData) {
        setFailed(true);
        setLoading(false);
      }
    }, 22000);
    tiles.on("tileloadend", () => {
      if (alive) {
        hasData = true;
        setFailed(false);
        setLoading(false);
      }
    });
    tiles.on("tileloaderror", () => {
      if (alive && !hasData) {
        setFailed(true);
        setLoading(false);
      }
    });
    instance.on("singleclick", (e) => {
      if (hasData) picker.current?.(longitudeLatitude(e.coordinate));
    });
    return () => {
      alive = false;
      window.clearTimeout(timeout);
      instance.dispose();
      tiles.dispose();
      map.current = null;
    };
  }, [revision, minZoom]);

  useEffect(() => {
    if (initialView && !picker.current) surface.current?.focus({ preventScroll: true });
    if (initialView && picker.current) {
      home.current = initialView;
      const view = map.current!.getView();
      view.cancelAnimations();
      view.setCenter(fromLonLat(initialView.centre));
      view.setZoom(initialView.zoom);
    }
  }, [initialView]);

  // Moving an editor pin must not move the map under the pointer.
  useEffect(() => {
    const view = map.current!.getView();
    if (!picker.current && !initialView && centre) {
      home.current = { centre, zoom: pin ? 16 : 13 };
      view.setCenter(fromLonLat(centre));
      view.setZoom(home.current.zoom);
    }
  }, [centre, pin, initialView]);

  useEffect(() => {
    const instance = map.current!;
    // Project only visible points. Keep the selected pin at its true position
    // and cycle through coincident uploads when a group is tapped.
    function project() {
      const size = instance.getSize();
      if (!size) return;
      const grouped: Marker[] = [];
      for (const item of locations) {
        const point = instance.getPixelFromCoordinate(item.coordinate);
        if (!point) continue;
        const [x, y] = point as Point;
        if (x < -40 || y < -40 || x > size[0]! + 40 || y > size[1]! + 45) continue;
        // A photo pin and town badge can occupy the same screen space.
        // Keep both reachable by tapping the group, whatever their precision.
        const other = grouped.find((p) => Math.hypot(p.x - x, p.y - y) < 42);
        if (other) other.items.push(...item.items);
        else
          grouped.push({
            x,
            y,
            items: [...item.items],
            active: item.active,
            approximate: item.approximate,
          });
      }
      setMarks(grouped);
      setZoom(instance.getView().getZoom() ?? minZoom);
    }
    instance.on("postrender", project);
    instance.render();
    return () => instance.un("postrender", project);
  }, [locations, revision, minZoom]);

  function adjust(by: number) {
    const view = map.current!.getView();
    if (!by) {
      view.setCenter(fromLonLat(home.current.centre));
      view.setZoom(home.current.zoom);
    } else view.setZoom(Math.round(view.getZoom() ?? 13) + by);
  }

  function movePin(e: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const start = dragStart.current;
    if (!start || !onPick) return;
    const point: Point = [e.clientX - start[0], e.clientY - start[1]];
    if (!commit) return setDrag(point);
    dragStart.current = null;
    setDrag(null);
    const rect = surface.current!.getBoundingClientRect();
    if (point[0] >= 0 && point[1] >= 0 && point[0] <= rect.width && point[1] <= rect.height) {
      onPick(longitudeLatitude(map.current!.getCoordinateFromPixel(point)));
    }
  }

  const markers = marks.map(({ items, active, x, y, approximate }) => {
    const bin = items[0]?.bin;
    const next = items[active && items.length > 1 ? 1 : 0];
    const town = items[0]?.place;
    const nearby = approximate && active ? items.filter((item) => item.place !== town).length : 0;
    const count = items.length - nearby;
    const caption = nearby ? "+" + nearby + " nearby" : "Town only";
    const label = approximate ? town?.name + " · " + caption : (bin?.title ?? "Drag the bin pin");
    return (
      <button
        key={bin?.id ?? "edit"}
        type="button"
        className={
          "local-marker" +
          (active ? " active" : "") +
          (approximate ? " town" : "") +
          (onPick ? " draggable" : "")
        }
        style={{ left: drag?.[0] ?? x, top: drag?.[1] ?? y }}
        aria-label={
          items.length > 1 ? label + " · " + items.length + " bins in group, show next" : label
        }
        title={label}
        onClick={(e) => {
          if (!catalogue || !next) return;
          // A pin moves with a pan, so the browser can still click it on release.
          // Keep keyboard activation and the same tap tolerance as the globe.
          const start = markerPress.current;
          markerPress.current = null;
          if (e.detail && start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) >= 6)
            return;
          catalogue.select(next);
        }}
        onPointerDown={(e) => {
          if (catalogue) {
            markerPress.current = [e.clientX, e.clientY];
            return;
          }
          if (!onPick || e.button !== 0 || failed || loading) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragStart.current = [e.clientX - x, e.clientY - y];
        }}
        onPointerMove={(e) => movePin(e, false)}
        onPointerUp={(e) => movePin(e, true)}
        onLostPointerCapture={() => {
          dragStart.current = null;
          setDrag(null);
        }}
      >
        {approximate ? (
          active ? (
            <>
              <span>{town?.name}</span>
              <small>{caption}</small>
            </>
          ) : (
            <span>{items.length}</span>
          )
        ) : (
          <>
            <span className="pin-bin">
              <Trash2 size={active ? 21 : 17} />
            </span>
            {active && !onPick && <Heart className="pin-heart" size={18} fill="currentColor" />}
          </>
        )}
        {items.length > 1 && (!approximate || active) && <b>{count}</b>}
      </button>
    );
  });

  return (
    <div className="local-map" style={{ backgroundColor: mapColours.land }}>
      {showBackdrop && backdrop}
      <div
        ref={surface}
        className="local-surface"
        tabIndex={0}
        role="group"
        aria-label={
          "Local map" +
          (place && !initialView ? " of " + place.name : "") +
          ". Use arrow keys to pan and plus or minus to zoom."
        }
      />
      {/* Keep wheel and pinch gestures over catalogue markers inside the map.
          In the editor the draggable pin needs to own its pointer instead. */}
      {catalogue && viewport ? createPortal(markers, viewport) : markers}
      <div className="globe-tools">
        <button
          type="button"
          onClick={() => adjust(1)}
          aria-label="Zoom in"
          disabled={zoom >= maxZoom}
        >
          <Plus />
        </button>
        <button
          type="button"
          onClick={() => adjust(-1)}
          aria-label="Zoom out"
          disabled={zoom <= minZoom}
        >
          <Minus />
        </button>
        <button type="button" onClick={() => adjust(0)} aria-label="Reset local map">
          <RotateCcw />
        </button>
      </div>
      {onPick && !failed && !loading && (
        <LocateFixed className="map-aim" aria-hidden="true" size={21} />
      )}
      {onPick && (
        <button
          type="button"
          className="pin-centre"
          disabled={loading || failed}
          onClick={() => onPick(longitudeLatitude(map.current!.getView().getCenter()!))}
        >
          <LocateFixed size={15} />
          Pin centre
        </button>
      )}
      {(loading || failed) && (
        <div className="local-status" role="status">
          {failed ? (
            <>
              Local map unavailable.{" "}
              <button type="button" onClick={() => retry((n) => n + 1)}>
                Try again
              </button>
            </>
          ) : (
            "Loading roads…"
          )}
        </div>
      )}
      <a
        className="local-credit"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        © OpenStreetMap contributors
      </a>
    </div>
  );
}
