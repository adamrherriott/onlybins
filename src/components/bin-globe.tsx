import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Loader2, Minus, Plus, RotateCcw, Trash2 } from "lucide-react";
import {
  camera,
  enterLocal,
  frame,
  globeZoomAtLocalScale,
  home,
  maxZoom,
  pan,
  pinsFor,
  project,
  wrap,
  zoomAt,
  type Camera,
} from "@/lib/globe";
import { drawGlobe, loadAtlas } from "@/lib/globe-canvas";
import type { Place, Point, Town } from "@/lib/map-places";

type Props = {
  towns: Town[];
  places: Place[];
  selected: Place[];
  featured?: Place | undefined;
  onSelect: (places: Place[]) => void;
  onPick?: (point: Point | null) => void;
  region?: Camera;
  initialView?: Camera | undefined;
  onLocal?: (view: Camera) => void;
};

function distance([x, y]: Point, [a, b]: Point) {
  return Math.hypot(x - a, y - b);
}

const overviewKey = ["world-atlas", "overview"] as const;
const detailKey = ["world-atlas", "detail"] as const;
type Atlas = Awaited<ReturnType<typeof loadAtlas>>;

// Reuse the cached coastlines at the incoming scale while the street tiles load.
export function GlobeBackdrop({ view }: { view: Camera }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cache = useQueryClient();
  useLayoutEffect(() => {
    const atlas = cache.getQueryData<Atlas>(detailKey) ?? cache.getQueryData<Atlas>(overviewKey);
    if (!atlas) return;
    const node = canvas.current!;
    const size = { width: node.clientWidth, height: node.clientHeight };
    const zoom = globeZoomAtLocalScale(view, size);
    drawGlobe(node, size, { centre: view.centre, zoom }, atlas, [], null);
  }, [cache, view]);
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}

export function BinGlobe({
  places,
  selected,
  onSelect,
  towns,
  onPick,
  region,
  featured,
  initialView,
  onLocal,
}: Props) {
  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const press = useRef<{ point: Point; places: Place[] } | null>(null);
  const animation = useRef(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [drag, setDrag] = useState<Point | null>(null);
  const [view, setView] = useState(() => initialView ?? region ?? frame(selected));
  const target = useRef({ selected, region });
  const [settledView, setSettledView] = useState(view);
  const settled = settledView === view;
  const overview = useQuery({
    queryKey: overviewKey,
    queryFn: () => loadAtlas(false),
    staleTime: Infinity,
  });
  const detail = useQuery({
    queryKey: detailKey,
    queryFn: () => loadAtlas(true),
    staleTime: Infinity,
    enabled: !!overview.data && view.zoom > 1.5,
  });
  const atlas = settled && view.zoom > 1.5 ? (detail.data ?? overview.data) : overview.data;
  const focused = selected.length === 1 && view.zoom >= 4 ? selected[0] : undefined;
  const pins = useMemo(
    () => (size.width ? pinsFor(places, view, size, focused, focused ? undefined : featured) : []),
    [places, view, size, focused, featured],
  );

  useLayoutEffect(() => {
    const node = surface.current!;
    // On zooming out, paint the cached globe before the first frame.
    if (initialView) {
      setSize({ width: node.clientWidth, height: node.clientHeight });
      node.focus({ preventScroll: true });
    }
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setSize((size) =>
        size.width === width && size.height === height ? size : { width, height },
      );
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [initialView]);

  useLayoutEffect(() => {
    if (size.width && canvas.current && atlas)
      drawGlobe(canvas.current, size, view, atlas, pins, settled ? towns : null);
  }, [size, view, atlas, pins, towns, settled]);

  useEffect(() => {
    if (settled) return;
    const timer = window.setTimeout(() => setSettledView(view), 100);
    return () => window.clearTimeout(timer);
  }, [view, settled]);

  // Keep drag/zoom frames local to the globe. Only a selection changes the results panel.
  const lastView = useRef(view);
  useLayoutEffect(() => {
    lastView.current = view;
  }, [view]);
  useEffect(() => {
    if (target.current.selected === selected && target.current.region === region) return;
    target.current = { selected, region };
    const start = lastView.current;
    const end = region ?? frame(selected, start.zoom);
    const delta = wrap(end.centre[0] - start.centre[0]);
    const startTime = performance.now();
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      (delta === 0 && start.centre[1] === end.centre[1] && start.zoom === end.zoom)
    ) {
      setView(end);
      return;
    }
    const tick = (time: number) => {
      const t = Math.max(0, Math.min(1, (time - startTime) / 520));
      const eased = t * t * (3 - 2 * t);
      setView(
        camera(
          start.centre[0] + delta * eased,
          start.centre[1] + (end.centre[1] - start.centre[1]) * eased,
          start.zoom * (end.zoom / start.zoom) ** eased,
        ),
      );
      if (t < 1) animation.current = requestAnimationFrame(tick);
    };
    animation.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animation.current);
  }, [selected, region]);

  const zoom = useCallback(
    (factor: number, point?: Point) => {
      cancelAnimationFrame(animation.current);
      const next = zoomAt(lastView.current, size, factor, point);
      const local = factor > 1 && onLocal && enterLocal(next, size);
      if (local) {
        onLocal(local);
        return;
      }
      lastView.current = next;
      setView(next);
    },
    [size, onLocal],
  );

  useEffect(() => {
    const node = surface.current!;
    function wheel(event: WheelEvent) {
      event.preventDefault();
      const rect = node.getBoundingClientRect();
      const step = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
      const factor = Math.exp(-Math.max(-200, Math.min(200, step)) * 0.003);
      zoom(factor, [event.clientX - rect.left, event.clientY - rect.top]);
    }
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [zoom]);

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    cancelAnimationFrame(animation.current);
    const node = event.currentTarget;
    const pin = (event.target as Element).closest<HTMLElement>("[data-pin]");
    const point: Point = [event.clientX, event.clientY];
    node.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, point);
    const hit = pin && pins[Number(pin.dataset["pin"])];
    press.current =
      (hit || onPick) && pointers.current.size === 1 ? { point, places: hit?.places ?? [] } : null;
    if (pointers.current.size > 1) setDrag(null);
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const point: Point = [event.clientX, event.clientY];
    if (press.current && distance(press.current.point, point) < 6) return;
    if (onPick && press.current?.places.length) {
      const rect = event.currentTarget.getBoundingClientRect();
      setDrag([point[0] - rect.left, point[1] - rect.top]);
      return;
    }
    press.current = null;
    pointers.current.set(event.pointerId, point);
    const other = Array.from(pointers.current.entries()).find(
      ([id]) => id !== event.pointerId,
    )?.[1];
    if (other) {
      const rect = event.currentTarget.getBoundingClientRect();
      const middle: Point = [
        (point[0] + other[0]) / 2 - rect.left,
        (point[1] + other[1]) / 2 - rect.top,
      ];
      const factor = distance(point, other) / Math.max(1, distance(previous, other));
      zoom(factor, middle);
    } else {
      setView((v) =>
        pan(v, project(v, size).scale(), point[0] - previous[0], point[1] - previous[1]),
      );
    }
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    if (press.current && event.type === "pointerup") {
      if (!onPick) onSelect(press.current.places);
      else if (!press.current.places.length || drag) {
        const rect = event.currentTarget.getBoundingClientRect();
        const point: Point = [event.clientX - rect.left, event.clientY - rect.top];
        const projection = project(view, size);
        const inGlobe = distance(point, [size.width / 2, size.height / 2]) <= projection.scale();
        onPick(inGlobe ? (projection.invert?.(point) ?? null) : null);
      }
    }
    setDrag(null);
    press.current = null;
  }

  function resetView() {
    if (!region) return onSelect([]);
    cancelAnimationFrame(animation.current);
    setView(region);
  }

  function zoomIn() {
    // A first + from the world overview follows the featured photo. Wheel
    // and pinch gestures always follow the pointer, including over open sea.
    if (onLocal && featured && view === home && !selected.length) return onSelect([featured]);
    zoom(1.7);
  }

  return (
    <div className="globe-stage">
      <div
        ref={surface}
        className="globe-surface"
        role="group"
        tabIndex={0}
        aria-label="Bin globe. Use arrow keys to rotate, plus or minus to zoom, and Home to reset."
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onDoubleClick={(event) => {
          if (onPick || (event.target as Element).closest("button")) return;
          const rect = event.currentTarget.getBoundingClientRect();
          zoom(2, [event.clientX - rect.left, event.clientY - rect.top]);
        }}
        onKeyDown={(event) => {
          const arrows: Record<string, Point> = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, 1],
            ArrowDown: [0, -1],
          };
          const movement = arrows[event.key];
          if (movement) {
            cancelAnimationFrame(animation.current);
            setView((v) =>
              camera(
                v.centre[0] + (movement[0] * 16) / v.zoom,
                v.centre[1] + (movement[1] * 16) / v.zoom,
                v.zoom,
              ),
            );
          } else if (event.key === "+" || event.key === "=") zoomIn();
          else if (event.key === "-") zoom(1 / 1.7);
          else if (event.key === "Home") resetView();
          else return;
          event.preventDefault();
        }}
      >
        <canvas ref={canvas} aria-hidden="true" />
        {atlas &&
          pins.map(({ places: group, count, x, y }, index) => {
            const first = group[0]!;
            const active = group.length === 1 && first === (focused ?? featured);
            const numbered = group.length > 1 || (!active && count > 1);
            const title =
              group.length === 1 ? first.name + ", " + first.country : group.length + " places";
            const label = onPick
              ? "Selected place: " + title
              : count + (count === 1 ? " bin in " : " bins in ") + title;
            return (
              <button
                type="button"
                key={first.key}
                className={
                  "globe-pin" +
                  (active ? " is-selected" : "") +
                  (first === focused ? " is-focused" : "")
                }
                aria-pressed={onPick ? undefined : active}
                style={{ left: drag?.[0] ?? x, top: drag?.[1] ?? y }}
                data-pin={index}
                aria-label={label}
                title={label}
                onClick={(e) => {
                  if (e.detail === 0) {
                    if (onPick) resetView();
                    else onSelect(group);
                  }
                }}
              >
                <span className={numbered ? "pin-count" : "pin-bin"}>
                  {numbered ? count : <Trash2 size={active ? 21 : 16} strokeWidth={2.25} />}
                </span>
                {active && !onPick && (
                  <Heart className="pin-heart" aria-hidden="true" size={18} fill="currentColor" />
                )}
                <span className="pin-label">
                  {group.length === 1 ? first.name : group.length + " places"}
                </span>
              </button>
            );
          })}
      </div>
      {overview.isError ? (
        <div className="globe-message">
          Globe unavailable. <button onClick={() => void overview.refetch()}>Try again</button>
        </div>
      ) : (
        !atlas && (
          <span className="globe-message" role="status">
            <Loader2 className="animate-spin" aria-label="Loading globe" />
          </span>
        )
      )}
      <div className="globe-tools">
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          disabled={view.zoom >= maxZoom}
          onClick={zoomIn}
        >
          <Plus />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          disabled={view.zoom <= 1}
          onClick={() => zoom(1 / 1.7)}
        >
          <Minus />
        </button>
        <button type="button" aria-label="Reset globe" title="Reset globe" onClick={resetView}>
          <RotateCcw />
        </button>
      </div>
      <div className="globe-hint">
        {onPick ? (
          "Tap to move the pin"
        ) : (
          <>
            Drag to spin <span>·</span> <span className="touch-hint">Pinch</span>
            <span className="mouse-hint">Scroll</span> to zoom
          </>
        )}
      </div>
    </div>
  );
}
