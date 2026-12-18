import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { linkedProfilePair, linkedProfileState } from "@/lib/bin-profile-transition";
import { installLinkedProfileMotion } from "@/lib/linked-profile-motion";

const board = { pathname: "/binboard", state: {} };
const profile = {
  pathname: "/bin/bin-one",
  state: linkedProfileState("bin-one", "/binboard", "botw-history-2026-11-30"),
};
const rect = (x: number, y: number, width: number, height: number) => ({
  x,
  y,
  width,
  height,
  left: x,
  top: y,
  right: x + width,
  bottom: y + height,
});
const drawImage = vi.fn();
const flight = { cancel: vi.fn(), onfinish: null as (() => void) | null };
const fly = vi.fn(() => flight);

beforeEach(() => {
  vi.clearAllMocks();
  flight.onfinish = null;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage,
  } as unknown as CanvasRenderingContext2D);
  Object.defineProperty(HTMLCanvasElement.prototype, "animate", { configurable: true, value: fly });
  vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return rect(
      parseFloat(this.style.left),
      parseFloat(this.style.top),
      parseFloat(this.style.width),
      parseFloat(this.style.height),
    ) as DOMRect;
  });
});

function rig() {
  type Location = typeof board | typeof profile;
  const callbacks = new Map<
    string,
    (event: { fromLocation: Location; toLocation: Location }) => void
  >();
  const router = {
    subscribe: (name: string, listener: (event: never) => void) => {
      callbacks.set(name, listener as never);
      return () => callbacks.delete(name);
    },
  };
  const frames = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    frames.set(++id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (frame: number) => frames.delete(frame));
  installLinkedProfileMotion(router as Parameters<typeof installLinkedProfileMotion>[0]);
  const fire = (name: string, fromLocation: Location = board, toLocation: Location = profile) =>
    callbacks.get(name)?.({ fromLocation, toLocation });
  return {
    fire,
    paint: () => {
      for (const [key, cb] of frames) {
        frames.delete(key);
        cb(0);
      }
    },
  };
}

function photo(bounds: ReturnType<typeof rect>, source?: string, id = "bin-one") {
  const image = document.createElement("img");
  const animate = vi.fn(() => ({ cancel: vi.fn() }));
  Object.defineProperties(image, {
    complete: { value: true, configurable: true },
    naturalWidth: { value: 350 },
    naturalHeight: { value: 400 },
    getBoundingClientRect: { value: () => bounds },
    animate: { value: animate },
  });
  if (source) {
    const link = document.createElement("a");
    link.dataset["linkedBin"] = id;
    link.dataset["linkedSource"] = source;
    link.append(image);
    document.body.append(link);
  } else {
    image.dataset["linkedProfilePhoto"] = id;
    const stage = document.createElement("div");
    stage.dataset["linkedProfileStage"] = id;
    Object.defineProperty(stage, "animate", { value: vi.fn(() => ({ cancel: vi.fn() })) });
    stage.append(image);
    document.body.append(stage);
  }
  return image;
}

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute("data-ob-linked-phase");
  Reflect.deleteProperty(HTMLCanvasElement.prototype, "animate");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("linked bin profile motion", () => {
  it("records the exact origin and matches both directions, not unrelated deep links", () => {
    expect(linkedProfilePair(board, profile)?.direction).toBe("open");
    expect(linkedProfilePair(profile, board)?.direction).toBe("return");
    expect(linkedProfilePair({ pathname: "/map", state: {} }, profile)).toBeUndefined();
    expect(linkedProfilePair(board, { ...profile, state: {} })).toBeUndefined();
    expect(linkedProfilePair(board, { ...profile, pathname: "/bin/bin-two" })).toBeUndefined();
  });

  it("moves the chosen thumbnail as the visible profile renders, without waiting for the full photo", () => {
    vi.useFakeTimers();
    const motion = rig();
    photo(rect(0, 0, 350, 400), "botw-current");
    const chosen = photo(rect(20, 80, 60, 60), "botw-history-2026-11-30");
    motion.fire("onBeforeNavigate");
    expect(document.documentElement.dataset["obLinkedPhase"]).toBe("waiting");
    expect(drawImage).toHaveBeenCalledWith(chosen, 0, 0, 350, 400);
    const overlay = document.querySelector<HTMLCanvasElement>(
      "canvas[data-linked-photo-snapshot]",
    )!;
    document.body.replaceChildren(overlay);
    const destination = photo(rect(10, 100, 350, 400));
    Object.defineProperty(destination, "complete", { value: false });
    const host = document.createElement("div");
    host.dataset["linkedPhotoHost"] = "";
    destination.parentElement!.append(host);
    host.append(destination);
    motion.fire("onResolved");
    motion.paint();
    expect(document.documentElement.dataset["obLinkedPhase"]).toBe("moving");
    expect(destination.animate).not.toHaveBeenCalled();
    expect(fly).toHaveBeenCalledWith(
      [
        expect.objectContaining({ left: "20px", width: "60px" }),
        expect.objectContaining({ left: "10px", width: "350px" }),
      ],
      expect.objectContaining({ duration: 280 }),
    );
    flight.onfinish?.();
    expect(host.contains(overlay)).toBe(true);
    expect(overlay.style.position).toBe("absolute");
    destination.dispatchEvent(new Event("load"));
    expect(document.documentElement).not.toHaveAttribute("data-ob-linked-phase");
    expect(overlay.isConnected).toBe(false);
  });

  it("never hides the destination when there is no decoded source photo", () => {
    vi.useFakeTimers();
    const motion = rig();
    motion.fire("onBeforeNavigate");
    expect(document.documentElement).not.toHaveAttribute("data-ob-linked-phase");
    const destination = photo(rect(10, 100, 350, 400));
    motion.fire("onResolved");
    motion.paint();
    expect(destination.parentElement?.animate).not.toHaveBeenCalled();
    expect(fly).not.toHaveBeenCalled();
    expect(document.documentElement).not.toHaveAttribute("data-ob-linked-phase");
  });

  it("returns to the matching thumbnail, not another appearance of the same bin", () => {
    vi.useFakeTimers();
    const motion = rig();
    photo(rect(10, 100, 350, 400));
    motion.fire("onBeforeNavigate", profile, { ...board, state: {} });
    const overlay = document.querySelector<HTMLCanvasElement>(
      "canvas[data-linked-photo-snapshot]",
    )!;
    document.body.replaceChildren(overlay);
    const wrong = photo(rect(20, 80, 60, 60), "botw-current");
    const other = photo(rect(20, 80, 60, 60), "botw-history-2026-11-30", "bin-two");
    const right = photo(rect(20, 80, 60, 60), "botw-history-2026-11-30");
    motion.fire("onResolved", profile, { ...board, state: {} });
    motion.paint();
    expect(wrong.style.visibility).toBe("");
    expect(other.style.visibility).toBe("");
    expect(right.style.visibility).toBe("hidden");
    flight.onfinish?.();
    expect(right.style.visibility).toBe("");
  });

  it("fails open if navigation or the destination image is slow", () => {
    vi.useFakeTimers();
    const motion = rig();
    photo(rect(20, 80, 60, 60), "botw-history-2026-11-30");
    motion.fire("onBeforeNavigate");
    expect(document.documentElement.dataset["obLinkedPhase"]).toBe("waiting");
    vi.advanceTimersByTime(1800);
    expect(document.documentElement).not.toHaveAttribute("data-ob-linked-phase");
    expect(document.querySelector("canvas[data-linked-photo-snapshot]")).toBeNull();
  });

  it("cancels a running return animation immediately when reduced motion is enabled", () => {
    vi.useFakeTimers();
    let changed: ((event: MediaQueryListEvent) => void) | undefined;
    vi.spyOn(window, "matchMedia").mockReturnValue({
      matches: false,
      addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
        changed = listener;
      },
    } as MediaQueryList);
    const motion = rig();
    photo(rect(10, 100, 350, 400));
    motion.fire("onBeforeNavigate", profile, board);
    const overlay = document.querySelector<HTMLCanvasElement>(
      "canvas[data-linked-photo-snapshot]",
    )!;
    document.body.replaceChildren(overlay);
    const target = photo(rect(20, 80, 60, 60), "botw-history-2026-11-30");
    motion.fire("onResolved", profile, board);
    motion.paint();
    expect(target.style.visibility).toBe("hidden");
    changed?.({ matches: true } as MediaQueryListEvent);
    expect(flight.cancel).toHaveBeenCalled();
    expect(target.style.visibility).toBe("");
    expect(overlay.isConnected).toBe(false);
    expect(document.documentElement).not.toHaveAttribute("data-ob-linked-phase");
  });

  it("respects reduced motion", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    const motion = rig();
    motion.fire("onBeforeNavigate");
    photo(rect(10, 100, 350, 400));
    motion.fire("onResolved");
    motion.paint();
    expect(fly).not.toHaveBeenCalled();
    expect(document.documentElement).not.toHaveAttribute("data-ob-linked-phase");
  });
});
