import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSwipeCard } from "@/hooks/use-swipe-card";
import { swipeTransformOffset, type VoteDecision } from "@/lib/voting";

type Motion = {
  finished: Promise<void>;
  resolve: () => void;
  cancel: () => void;
  duration: number;
  frames: Keyframe[];
};
const motions: Motion[] = [];
const setPointerCapture = vi.fn();
const releasePointerCapture = vi.fn();
const hasPointerCapture = vi.fn(() => true);
const descriptors = new Map<string, PropertyDescriptor | undefined>();

beforeEach(() => {
  motions.length = 0;
  const animate = vi.fn((frames: Keyframe[], options: KeyframeAnimationOptions) => {
    let resolve!: () => void;
    const finished = new Promise<void>((done) => {
      resolve = done;
    });
    // Model animation settlement and cancellation. Computed in-flight
    // transforms are supplied explicitly in interruption tests.
    const motion = {
      finished,
      resolve,
      cancel: vi.fn(resolve),
      duration: Number(options.duration),
      frames,
    };
    motions.push(motion);
    return motion;
  });
  const stubs = { animate, setPointerCapture, releasePointerCapture, hasPointerCapture };
  for (const [name, value] of Object.entries(stubs)) {
    descriptors.set(name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name));
    Object.defineProperty(HTMLElement.prototype, name, { value, configurable: true });
  }
});

afterEach(() => {
  cleanup();
  for (const [name, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(HTMLElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLElement.prototype, name);
  }
  vi.restoreAllMocks();
});

function mount(
  save = vi.fn<(decision: VoteDecision) => Promise<void>>().mockResolvedValue(undefined),
  width = 300,
) {
  const saved = vi.fn();
  const tapped = vi.fn();
  function Fixture() {
    const swipe = useSwipeCard(save, saved, "bin-one");
    return (
      <>
        <img ref={swipe.previewRef} alt="Next photo" />
        <article ref={swipe.cardRef} {...swipe.handlers} aria-label="Test bin" onClick={tapped} />
        <button disabled={swipe.busy} onClick={() => void swipe.decide("love")}>
          Love
        </button>
      </>
    );
  }
  render(<Fixture />);
  const card = screen.getByRole("article", { name: "Test bin" });
  Object.defineProperty(card, "offsetWidth", { value: width });
  const preview = screen.getByAltText("Next photo");
  function pointer(
    type: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel",
    x: number,
    time: number,
    y = 0,
  ) {
    const event = createEvent[type](card, {
      pointerId: 1,
      isPrimary: true,
      button: 0,
      clientX: x,
      clientY: y,
    });
    // Some jsdom versions construct a generic Event for pointer events.
    for (const [key, value] of Object.entries({
      pointerId: 1,
      isPrimary: true,
      button: 0,
      clientX: x,
      clientY: y,
      timeStamp: 1000 + time,
    })) {
      Object.defineProperty(event, key, { value });
    }
    fireEvent(card, event);
  }
  return { card, pointer, save, saved, tapped, preview };
}

async function finishMotion(index = motions.length - 1) {
  await act(async () => {
    motions[index]!.resolve();
  });
}

describe("Discover swipe interaction", () => {
  it.each([
    [1, "love"],
    [-1, "pass"],
  ] as const)("commits a quick horizontal flick (%s)", async (direction, decision) => {
    const { pointer, save, saved, tapped, card } = mount();
    pointer("pointerDown", 150, 0);
    pointer("pointerMove", 150 + direction * 25, 15);
    pointer("pointerMove", 150 + direction * 85, 35);
    pointer("pointerUp", 150 + direction * 90, 40);
    expect(save).toHaveBeenCalledExactlyOnceWith(decision);
    expect(motions[0]!.duration).toBeLessThan(280);
    expect(saved).not.toHaveBeenCalled();
    fireEvent.click(card);
    expect(tapped).not.toHaveBeenCalled();
    await finishMotion();
    expect(saved).toHaveBeenCalledTimes(1);
  });

  it.each([1, -1])(
    "reveals the next photo progressively and restores its fade (%s)",
    async (direction) => {
      const { pointer, preview, save } = mount(undefined, 400);
      pointer("pointerDown", 200, 0);
      pointer("pointerMove", 200 + direction * 100, 200);
      expect(Number(preview.style.opacity)).toBeCloseTo(0.675);
      pointer("pointerMove", 200 + direction * 180, 400);
      expect(Number(preview.style.opacity)).toBeCloseTo(0.855);
      pointer("pointerUp", 200 + direction * 180, 550);
      expect(save).not.toHaveBeenCalled();
      expect(Number(preview.style.opacity)).toBe(0.45);
      expect(preview.style.getPropertyValue("--preview-fade-duration")).toBe("320ms");
      await finishMotion();
    },
  );

  it("waits for the save even when the fling has finished", async () => {
    let complete!: () => void;
    const pending = new Promise<void>((resolve) => {
      complete = resolve;
    });
    const { pointer, save, saved, preview } = mount(vi.fn().mockReturnValue(pending));
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 185, 25);
    pointer("pointerUp", 190, 30);
    await finishMotion();
    expect(saved).not.toHaveBeenCalled();
    expect(Number(preview.style.opacity)).toBe(0.9);
    expect(screen.getByRole("button", { name: "Love" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Love" }));
    expect(save).toHaveBeenCalledTimes(1);
    await act(async () => {
      complete();
    });
    expect(saved).toHaveBeenCalledTimes(1);
  });

  it("uses a gentle exit for a slow long swipe and the normal timing for a button", async () => {
    const { pointer, save, saved } = mount();
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 150, 200);
    pointer("pointerMove", 250, 400);
    pointer("pointerUp", 250, 540);
    expect(save).toHaveBeenCalledExactlyOnceWith("love");
    expect(motions[0]!.duration).toBe(360);
    await finishMotion();
    expect(saved).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Love" }));
    expect(motions[1]!.duration).toBe(280);
    await finishMotion();
  });

  it.each([
    ["short slow", 149, 200, 0],
    ["short fast", 89, 20, 0],
    ["short fast left", -89, 20, 0],
    ["paused", 100, 20, 0],
    ["tiny fast", 20, 15, 0],
    ["vertical", 160, 20, 190],
  ])("returns a %s gesture without a vote", async (_label, distance, moveTime, vertical) => {
    const { pointer, save, saved } = mount();
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 100 + Number(distance), Number(moveTime), Number(vertical));
    pointer(
      "pointerUp",
      100 + Number(distance),
      Number(moveTime) + (_label === "paused" ? 150 : 5),
      Number(vertical),
    );
    expect(save).not.toHaveBeenCalled();
    if (_label === "vertical") {
      expect(motions).toHaveLength(0);
    } else {
      const motion = motions[0]!;
      expect(motion.duration).toBeGreaterThan(180);
      expect(motion.duration).toBeLessThanOrEqual(320);
      expect(swipeTransformOffset(String(motion.frames.at(-1)?.["transform"]))).toBe(0);
      await finishMotion();
    }
    expect(saved).not.toHaveBeenCalled();
  });

  it("uses a small, mirrored rebound and settles precisely at centre", async () => {
    const { pointer, save, saved, card } = mount();
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 160, 200);
    pointer("pointerUp", 160, 210);
    const right = motions[0]!;
    expect(right.frames).toHaveLength(3);
    expect(swipeTransformOffset(String(right.frames[1]!["transform"]))).toBe(-6);
    await finishMotion();
    expect(swipeTransformOffset(card.style.transform)).toBe(0);
    pointer("pointerDown", 100, 300);
    pointer("pointerMove", 40, 500);
    pointer("pointerUp", 40, 510);
    expect(swipeTransformOffset(String(motions[1]!.frames[1]!["transform"]))).toBe(6);
    await finishMotion();
    expect(save).not.toHaveBeenCalled();
    expect(saved).not.toHaveBeenCalled();
  });

  it("does not overshoot for tiny abandoned swipes", async () => {
    const { pointer, card, save } = mount();
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 109, 50);
    pointer("pointerUp", 109, 60);
    expect(motions[0]!.frames).toHaveLength(2);
    expect(motions[0]!.duration).toBeLessThan(180);
    await finishMotion();
    expect(swipeTransformOffset(card.style.transform)).toBe(0);
    expect(save).not.toHaveBeenCalled();
  });

  it("freezes and re-grabs a returning card without residual offset counting towards a vote", async () => {
    const { pointer, card, save, tapped } = mount();
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 245, 230);
    pointer("pointerUp", 245, 240);
    const spring = motions[0]!;
    // The browser would supply this computed in-flight matrix while the
    // transform animation is moving. Simulate the pose just before re-grab.
    card.style.transform = "matrix(1, 0, 0, 1, 130, 0)";
    pointer("pointerDown", 100, 260);
    expect(spring.cancel).toHaveBeenCalledTimes(1);
    expect(swipeTransformOffset(card.style.transform)).toBe(130);
    pointer("pointerMove", 125, 300);
    expect(swipeTransformOffset(card.style.transform)).toBe(155);
    await act(async () => {
      await spring.finished;
    });
    expect(swipeTransformOffset(card.style.transform)).toBe(155);
    pointer("pointerUp", 125, 310);
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(card);
    expect(tapped).not.toHaveBeenCalled();
    await finishMotion();
    expect(swipeTransformOffset(card.style.transform)).toBe(0);
  });

  it("can commit a fresh vote in the opposite direction during a return", async () => {
    const { pointer, card, save, saved } = mount();
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 160, 200);
    pointer("pointerUp", 160, 210);
    card.style.transform = "matrix(1, 0, 0, 1, 20, 0)";
    pointer("pointerDown", 100, 230);
    pointer("pointerMove", 15, 255);
    pointer("pointerUp", 10, 260);
    expect(save).toHaveBeenCalledExactlyOnceWith("pass");
    expect(motions[1]!.duration).toBeLessThan(280);
    expect(saved).not.toHaveBeenCalled();
    await finishMotion();
    expect(saved).toHaveBeenCalledTimes(1);
  });

  it("does not animate an abandoned swipe when reduced motion is enabled", () => {
    const base = window.matchMedia.bind(window);
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...base(query),
      matches: query.includes("reduced-motion"),
    }));
    const { pointer, card, save } = mount();
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 130, 200);
    pointer("pointerUp", 130, 220);
    expect(motions).toHaveLength(0);
    expect(swipeTransformOffset(card.style.transform)).toBe(0);
    expect(save).not.toHaveBeenCalled();
  });

  it("does not vote on pointer cancellation", async () => {
    const { pointer, save } = mount();
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 270, 20);
    pointer("pointerCancel", 270, 25);
    pointer("pointerUp", 270, 30);
    expect(save).not.toHaveBeenCalled();
    await finishMotion();
  });

  it("returns the original card and does not advance on save failure", async () => {
    const { pointer, save, saved, card, preview } = mount(
      vi.fn().mockRejectedValue(new Error("Network")),
    );
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 185, 25);
    pointer("pointerUp", 195, 30);
    await waitFor(() => expect(motions).toHaveLength(2));
    expect(save).toHaveBeenCalledExactlyOnceWith("love");
    expect(motions[1]!.duration).toBe(240);
    expect(Number(preview.style.opacity)).toBe(0.45);
    await finishMotion();
    expect(saved).not.toHaveBeenCalled();
    expect(card.style.transform).toContain("translate3d(0px");
    expect(screen.getByRole("button", { name: "Love" })).toBeEnabled();
  });

  it("allows an ordinary tap to open the bin", async () => {
    const { pointer, card, tapped, save } = mount();
    pointer("pointerDown", 100, 0);
    pointer("pointerUp", 101, 20);
    fireEvent.click(card);
    expect(tapped).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
    expect(motions).toHaveLength(0);
  });

  it("honours reduced motion", async () => {
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      matches: query.includes("reduced-motion"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    const { pointer } = mount();
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 185, 25);
    pointer("pointerUp", 195, 30);
    expect(motions[0]!.duration).toBe(0);
    await finishMotion();
  });
});
