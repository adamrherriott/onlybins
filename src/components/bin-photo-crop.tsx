import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import type { ImageCrop } from "@/lib/media";

const ratios = { Discover: 0.83, Landscape: 4 / 3, "Free-form": null };
type Mode = keyof typeof ratios;
export type PhotoCrop = { mode: Mode; area: ImageCrop };
type Point = { x: number; y: number };

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function fitCrop(
  width: number,
  height: number,
  ratio: number | null,
): ImageCrop {
  const w = ratio ? Math.min(width, height * ratio) : width;
  const h = ratio ? w / ratio : height;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function BinPhotoCrop({
  src,
  applied,
  onApply,
  onClose,
}: {
  src: string;
  applied: PhotoCrop | null;
  onApply: (crop: PhotoCrop | null) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const resizing = useRef(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<Mode>(applied?.mode ?? "Discover");
  const [area, setArea] = useState<ImageCrop | null>(null);

  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, []);

  const full = fitCrop(size.width, size.height, ratios[mode]);
  const minWidth = Math.min(full.width, Math.max(1, full.width / 5));
  const minHeight = Math.min(full.height, Math.max(1, full.height / 5));

  function moveCrop(crop: ImageCrop, x: number, y: number) {
    return {
      ...crop,
      x: clamp(x, 0, size.width - crop.width),
      y: clamp(y, 0, size.height - crop.height),
    };
  }

  function zoom(crop: ImageCrop, factor: number, anchor: Point) {
    const scale = clamp(
      factor,
      Math.max(minWidth / crop.width, minHeight / crop.height),
      Math.min(size.width / crop.width, size.height / crop.height),
    );
    return moveCrop(
      { ...crop, width: crop.width * scale, height: crop.height * scale },
      anchor.x + (crop.x - anchor.x) * scale,
      anchor.y + (crop.y - anchor.y) * scale,
    );
  }

  function point(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) * size.width) / bounds.width,
      y: ((event.clientY - bounds.top) * size.height) / bounds.height,
    };
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const next = point(event);
    const other = [...pointers.current].find(
      ([id]) => id !== event.pointerId,
    )?.[1];
    pointers.current.set(event.pointerId, next);
    const resize = resizing.current;
    setArea((crop) => {
      if (!crop) return crop;
      if (other) {
        const before = distance(previous, other);
        const after = distance(next, other);
        if (!after || !before) return crop;
        const anchor = {
          x: (previous.x + other.x) / 2,
          y: (previous.y + other.y) / 2,
        };
        const scaled = zoom(crop, before / after, anchor);
        return moveCrop(
          scaled,
          scaled.x - (next.x - previous.x) / 2,
          scaled.y - (next.y - previous.y) / 2,
        );
      }
      if (resize) {
        return {
          ...crop,
          width: clamp(
            crop.width + next.x - previous.x,
            minWidth,
            size.width - crop.x,
          ),
          height: clamp(
            crop.height + next.y - previous.y,
            minHeight,
            size.height - crop.y,
          ),
        };
      }
      return moveCrop(
        crop,
        crop.x + next.x - previous.x,
        crop.y + next.y - previous.y,
      );
    });
  }

  const zoomFrame =
    area && mode === "Free-form"
      ? fitCrop(size.width, size.height, area.width / area.height)
      : full;
  const zoomLevel = area ? zoomFrame.width / area.width : 1;
  const maxZoom = area
    ? Math.min(zoomFrame.width / minWidth, zoomFrame.height / minHeight)
    : 1;
  const previewScale = area ? Math.min(0.83 / area.width, 1 / area.height) : 0;
  const previewWidth = area ? ((area.width * previewScale) / 0.83) * 100 : 0;
  const previewHeight = area ? area.height * previewScale * 100 : 0;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="bin-crop-title"
      className="fixed inset-0 m-auto max-h-[94dvh] w-[min(94vw,620px)] overflow-y-auto rounded-2xl border bg-card p-4 text-card-foreground shadow-xl backdrop:bg-black/65"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <h2 id="bin-crop-title" className="text-xl font-bold">
        Adjust photo
      </h2>
      <div
        className="my-3 flex flex-wrap gap-2"
        aria-label="Crop shape"
        role="group"
      >
        {(Object.keys(ratios) as Mode[]).map((option) => (
          <Button
            key={option}
            type="button"
            variant={mode === option ? "default" : "outline"}
            aria-pressed={mode === option}
            disabled={!area}
            onClick={() => {
              setMode(option);
              setArea(fitCrop(size.width, size.height, ratios[option]));
            }}
          >
            {option}
          </Button>
        ))}
      </div>
      <p className="mb-2 text-sm text-muted-foreground">
        Drag the frame to reposition it. Pinch or use the slider to zoom.
        {mode === "Free-form" &&
          " Drag the bottom-right handle to resize the frame."}
      </p>
      <div
        className="relative mx-auto w-fit touch-none select-none overflow-hidden rounded-md"
        tabIndex={area ? 0 : -1}
        aria-label="Crop frame. Use the arrow keys to move it."
        onKeyDown={(event) => {
          const shift = event.shiftKey ? 0.05 : 0.01;
          const offsets: Record<string, Point> = {
            ArrowLeft: { x: -shift, y: 0 },
            ArrowRight: { x: shift, y: 0 },
            ArrowUp: { x: 0, y: -shift },
            ArrowDown: { x: 0, y: shift },
          };
          const offset = offsets[event.key];
          if (!area || !offset) return;
          event.preventDefault();
          setArea(
            moveCrop(
              area,
              area.x + offset.x * size.width,
              area.y + offset.y * size.height,
            ),
          );
        }}
        onPointerDown={(event) => {
          if (!area || event.button !== 0 || pointers.current.size >= 2) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          if (!pointers.current.size)
            resizing.current =
              event.target instanceof HTMLElement && event.target.dataset["resize"] === "true";
          else resizing.current = false;
          pointers.current.set(event.pointerId, point(event));
        }}
        onPointerMove={pointerMove}
        onLostPointerCapture={(event) => {
          pointers.current.delete(event.pointerId);
        }}
      >
        <img
          src={src}
          alt="Photo to crop"
          draggable={false}
          className="block max-h-[36dvh] max-w-full"
          onLoad={(event) => {
            const { naturalWidth: width, naturalHeight: height } =
              event.currentTarget;
            setSize({ width, height });
            setArea(applied?.area ?? fitCrop(width, height, ratios.Discover));
          }}
          onError={() => setFailed(true)}
        />
        {area && (
          <div
            className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
            style={{
              left: `${(area.x / size.width) * 100}%`,
              top: `${(area.y / size.height) * 100}%`,
              width: `${(area.width / size.width) * 100}%`,
              height: `${(area.height / size.height) * 100}%`,
            }}
          >
            {mode === "Free-form" && (
              <span
                data-resize="true"
                aria-hidden="true"
                className="pointer-events-auto absolute -bottom-1 -right-1 size-7 cursor-nwse-resize rounded-tl-lg border-2 border-white bg-primary"
              />
            )}
          </div>
        )}
      </div>
      {failed && <p role="alert">This photograph couldn’t be opened.</p>}
      {area && (
        <div className="my-3 flex items-center gap-4">
          <label className="flex flex-1 flex-col gap-1 text-sm">
            Zoom
            <input
              type="range"
              min={1}
              max={maxZoom}
              step="any"
              value={zoomLevel}
              onChange={(event) =>
                setArea(
                  zoom(area, zoomLevel / Number(event.target.value), {
                    x: area.x + area.width / 2,
                    y: area.y + area.height / 2,
                  }),
                )
              }
            />
          </label>
          <div className="text-center text-xs">
            <div
              aria-hidden="true"
              className="mx-auto flex aspect-[0.83] w-14 items-center justify-center overflow-hidden rounded bg-muted"
            >
              <div
                className="relative overflow-hidden"
                style={{
                  width: `${previewWidth}%`,
                  height: `${previewHeight}%`,
                }}
              >
                <img
                  src={src}
                  alt=""
                  className="absolute max-w-none"
                  style={{
                    width: `${(size.width / area.width) * 100}%`,
                    height: `${(size.height / area.height) * 100}%`,
                    left: `${(-area.x / area.width) * 100}%`,
                    top: `${(-area.y / area.height) * 100}%`,
                  }}
                />
              </div>
            </div>
            Discover preview
          </div>
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {applied && (
          <Button type="button" variant="ghost" onClick={() => onApply(null)}>
            Use original
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          onClick={() => setArea(full)}
          disabled={!area}
        >
          Reset
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="button"
          disabled={!area}
          onClick={() => area && onApply({ mode, area })}
        >
          Use this crop
        </Button>
      </div>
    </dialog>
  );
}
