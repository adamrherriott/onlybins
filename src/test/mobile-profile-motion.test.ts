import { afterEach, describe, expect, it, vi } from "vitest";
import { discoverProfileState } from "@/lib/bin-profile-transition";
import { installMobileProfileMotion, mobilePhotoMotion } from "@/lib/mobile-profile-motion";

const binId = "bin-one";
const home = { pathname: "/", state: {} };
const profile = { pathname: "/bin/bin-one", state: discoverProfileState(binId) };
const map = { pathname: "/map", state: {} };
const sourceRect = { x: 20, y: 160, width: 350, height: 420 };
const targetRect = { x: 16, y: 100, width: 358, height: 400 };

function fakeMedia(compact = true, reduced = false) {
  const original = window.matchMedia;
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    ...original(query),
    matches: query.includes("max-width") ? compact : reduced,
  }));
}

function rig() {
  type Location = typeof home | typeof profile;
  type Event = { fromLocation: Location; toLocation: Location };
  const callbacks = new Map<string, (event: Event) => void>();
  const router = {
    subscribe: (name: string, listener: (event: Event) => void) => {
      callbacks.set(name, listener);
      return () => callbacks.delete(name);
    },
  };
  const raf = new Map<number, FrameRequestCallback>();
  let frameId = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    raf.set(++frameId, cb);
    return frameId;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => raf.delete(id));
  installMobileProfileMotion(router as Parameters<typeof installMobileProfileMotion>[0]);
  return {
    before: (fromLocation: Location, toLocation: Location) =>
      callbacks.get("onBeforeNavigate")?.({ fromLocation, toLocation }),
    resolved: (fromLocation: Location, toLocation: Location) =>
      callbacks.get("onResolved")?.({ fromLocation, toLocation }),
    paint: () => {
      for (const [id, cb] of raf) {
        raf.delete(id);
        cb(0);
      }
    },
  };
}

function fakePhoto(id = binId, rect = targetRect, complete = true) {
  const element = document.createElement("img");
  element.dataset["binTransitionPhoto"] = id;
  Object.defineProperties(element, {
    complete: { value: complete },
    naturalWidth: { value: complete ? 350 : 0 },
    getBoundingClientRect: { value: () => rect },
  });
  const cancel = vi.fn();
  const animate = vi.fn(() => ({ cancel }));
  Object.defineProperty(element, "animate", { value: animate });
  document.body.replaceChildren(element);
  return { element, animate, cancel };
}

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("mobile Discover photo motion", () => {
  it("uses the photo's previous position and a visible change even with nearly matching boxes", () => {
    expect(mobilePhotoMotion("open", targetRect, sourceRect)).toEqual({
      x: 0,
      y: 70,
      scale: 0.94,
    });
    expect(mobilePhotoMotion("open", targetRect, targetRect)).toEqual({
      x: 0,
      y: 28,
      scale: 0.94,
    });
    expect(mobilePhotoMotion("return", targetRect, targetRect).y).toBe(-28);
  });

  it("bounds extreme offsets and scales, or falls back for unavailable geometry", () => {
    expect(
      mobilePhotoMotion("open", targetRect, { x: 2000, y: -3000, width: 100, height: 100 }),
    ).toEqual({
      x: 80,
      y: -120,
      scale: 0.86,
    });
    expect(mobilePhotoMotion("return", targetRect, { ...sourceRect, x: NaN })).toEqual({
      x: 0,
      y: -28,
      scale: 0.94,
    });
  });

  it("animates the destination photo and profile details without a native page transition", () => {
    fakeMedia();
    const motion = rig();
    fakePhoto(binId, sourceRect);
    motion.before(home, profile);
    const destination = fakePhoto();
    const details = document.createElement("div");
    details.dataset["binTransitionDetails"] = binId;
    const animate = vi.fn(() => ({ cancel: vi.fn() }));
    Object.defineProperty(details, "animate", { value: animate });
    document.body.append(details);
    motion.resolved(home, profile);
    motion.paint();
    expect(destination.animate).toHaveBeenCalledWith(
      [
        { transform: "translate3d(0px, 70px, 0) scale(0.94)", opacity: 0.72 },
        { transform: "none", opacity: 1 },
      ],
      expect.objectContaining({ duration: 360 }),
    );
    expect(animate).toHaveBeenCalledTimes(1);
    motion.before(profile, map);
    expect(destination.cancel).toHaveBeenCalledTimes(1);
  });

  it("animates back to Discover but never morphs a different bin into the previous one", () => {
    fakeMedia();
    const motion = rig();
    fakePhoto(binId, sourceRect);
    motion.before(profile, home);
    const next = fakePhoto("bin-two");
    motion.resolved(profile, home);
    motion.paint();
    expect(next.animate).toHaveBeenCalledWith(
      expect.arrayContaining([
        { transform: "translate3d(0px, -28px, 0) scale(0.94)", opacity: 0.72 },
      ]),
      expect.anything(),
    );
  });

  it("waits for a slow image only while the destination is current", () => {
    fakeMedia();
    const motion = rig();
    fakePhoto(binId, sourceRect);
    motion.before(home, profile);
    const destination = fakePhoto(binId, targetRect, false);
    motion.resolved(home, profile);
    motion.paint();
    expect(destination.animate).not.toHaveBeenCalled();
    destination.element.dispatchEvent(new Event("load"));
    expect(destination.animate).toHaveBeenCalledTimes(1);

    motion.before(profile, home);
    const next = fakePhoto(binId, targetRect, false);
    motion.resolved(profile, home);
    motion.paint();
    motion.before(home, map);
    next.element.dispatchEvent(new Event("load"));
    expect(next.animate).not.toHaveBeenCalled();
  });

  it.each([
    [false, false],
    [true, true],
  ])("does not animate compact=%s reduced-motion=%s", (compact, reduced) => {
    fakeMedia(compact, reduced);
    const motion = rig();
    fakePhoto(binId, sourceRect);
    motion.before(home, profile);
    const destination = fakePhoto();
    motion.resolved(home, profile);
    motion.paint();
    expect(destination.animate).not.toHaveBeenCalled();
  });

  it("does not animate unrelated navigation or a direct profile entry", () => {
    fakeMedia();
    const motion = rig();
    motion.before(map, profile);
    const destination = fakePhoto();
    motion.resolved(map, profile);
    motion.paint();
    expect(destination.animate).not.toHaveBeenCalled();
    const direct = { ...profile, state: {} };
    motion.before(home, direct);
    motion.resolved(home, direct);
    motion.paint();
    expect(destination.animate).not.toHaveBeenCalled();
  });
});
