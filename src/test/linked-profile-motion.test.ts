import { afterEach, describe, expect, it, vi } from "vitest";
import { linkedProfilePair, linkedProfileState } from "@/lib/bin-profile-transition";
import { installLinkedProfileMotion } from "@/lib/linked-profile-motion";

const board = { pathname: "/binboard", state: {} };
const profile = {
  pathname: "/bin/bin-one",
  state: linkedProfileState("bin-one", "/binboard", "botw-history-2026-11-30"),
};
const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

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
    complete: { value: true },
    naturalWidth: { value: 350 },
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
    document.body.append(image);
  }
  return animate;
}

afterEach(() => {
  document.body.replaceChildren();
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

  it("uses the chosen thumbnail even when the same bin appears in multiple lists", () => {
    vi.useFakeTimers();
    const motion = rig();
    photo(rect(0, 0, 350, 400), "botw-current");
    photo(rect(20, 80, 60, 60), "botw-history-2026-11-30");
    motion.fire("onBeforeNavigate");
    document.body.replaceChildren();
    const animate = photo(rect(10, 100, 350, 400));
    motion.fire("onResolved");
    motion.paint();
    expect(animate).toHaveBeenCalledOnce();
    expect(animate).toHaveBeenCalledWith(
      [
        expect.objectContaining({ transform: expect.stringContaining("scale(0.45)") }),
        { transform: "none", opacity: 1 },
      ],
      expect.objectContaining({ duration: 360 }),
    );
  });

  it("does not animate a different thumbnail on return", () => {
    vi.useFakeTimers();
    const motion = rig();
    photo(rect(10, 100, 350, 400));
    motion.fire("onBeforeNavigate", profile, { ...board, state: {} });
    document.body.replaceChildren();
    const wrong = photo(rect(20, 80, 60, 60), "botw-current");
    const other = photo(rect(20, 80, 60, 60), "botw-history-2026-11-30", "bin-two");
    const right = photo(rect(20, 80, 60, 60), "botw-history-2026-11-30");
    motion.fire("onResolved", profile, { ...board, state: {} });
    motion.paint();
    expect(wrong).not.toHaveBeenCalled();
    expect(other).not.toHaveBeenCalled();
    expect(right).toHaveBeenCalledOnce();
  });

  it("respects reduced motion", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    const motion = rig();
    motion.fire("onBeforeNavigate");
    const animate = photo(rect(10, 100, 350, 400));
    motion.fire("onResolved");
    motion.paint();
    expect(animate).not.toHaveBeenCalled();
  });
});
