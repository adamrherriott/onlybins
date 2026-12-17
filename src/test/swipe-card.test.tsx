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
import type { VoteDecision } from "@/lib/voting";

type Motion = {
  finished: Promise<void>;
  resolve: () => void;
  cancel: () => void;
  duration: number;
};
const motions: Motion[] = [];
const setPointerCapture = vi.fn();
const releasePointerCapture = vi.fn();
const hasPointerCapture = vi.fn(() => true);
const descriptors = new Map<string, PropertyDescriptor | undefined>();

beforeEach(() => {
  motions.length = 0;
  const animate = vi.fn((_frames, options: KeyframeAnimationOptions) => {
    let resolve!: () => void;
    const finished = new Promise<void>((done) => {
      resolve = done;
    });
    // Model the animation settling or being cancelled; actual compositor behaviour
    // is separately exercised in a real-browser fixture.
    const motion = {
      finished,
      resolve,
      cancel: vi.fn(resolve),
      duration: Number(options.duration),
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
) {
  const saved = vi.fn();
  const tapped = vi.fn();
  function Fixture() {
    const swipe = useSwipeCard(save, saved, "bin-one");
    return (
      <>
        <article ref={swipe.cardRef} {...swipe.handlers} aria-label="Test bin" onClick={tapped} />
        <button disabled={swipe.busy} onClick={() => void swipe.decide("love")}>
          Love
        </button>
      </>
    );
  }
  render(<Fixture />);
  const card = screen.getByRole("article", { name: "Test bin" });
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
  return { card, pointer, save, saved, tapped };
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
    pointer("pointerMove", 150 + direction * 55, 35);
    pointer("pointerUp", 150 + direction * 60, 40);
    expect(save).toHaveBeenCalledExactlyOnceWith(decision);
    expect(motions[0]!.duration).toBeLessThan(280);
    expect(saved).not.toHaveBeenCalled();
    fireEvent.click(card);
    expect(tapped).not.toHaveBeenCalled();
    await finishMotion();
    expect(saved).toHaveBeenCalledTimes(1);
  });

  it("waits for the save even when the fling has finished", async () => {
    let complete!: () => void;
    const pending = new Promise<void>((resolve) => {
      complete = resolve;
    });
    const { pointer, save, saved } = mount(vi.fn().mockReturnValue(pending));
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 150, 25);
    pointer("pointerUp", 160, 30);
    await finishMotion();
    expect(saved).not.toHaveBeenCalled();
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
    pointer("pointerMove", 200, 400);
    pointer("pointerUp", 200, 540);
    expect(save).toHaveBeenCalledExactlyOnceWith("love");
    expect(motions[0]!.duration).toBe(360);
    await finishMotion();
    expect(saved).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Love" }));
    expect(motions[1]!.duration).toBe(280);
    await finishMotion();
  });

  it.each([
    ["short slow", 60, 200, 0],
    ["paused", 60, 20, 0],
    ["tiny fast", 20, 15, 0],
    ["vertical", 60, 20, 130],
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
    expect(motions[0]!.duration).toBe(220);
    await finishMotion();
    expect(saved).not.toHaveBeenCalled();
  });

  it("does not vote on pointer cancellation", async () => {
    const { pointer, save } = mount();
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 180, 20);
    pointer("pointerCancel", 180, 25);
    pointer("pointerUp", 180, 30);
    expect(save).not.toHaveBeenCalled();
    await finishMotion();
  });

  it("returns the original card and does not advance on save failure", async () => {
    const { pointer, save, saved, card } = mount(vi.fn().mockRejectedValue(new Error("Network")));
    pointer("pointerDown", 100, 0);
    pointer("pointerMove", 160, 25);
    pointer("pointerUp", 160, 30);
    await waitFor(() => expect(motions).toHaveLength(2));
    expect(save).toHaveBeenCalledExactlyOnceWith("love");
    expect(motions[1]!.duration).toBe(240);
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
    await finishMotion();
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
    pointer("pointerMove", 160, 25);
    pointer("pointerUp", 160, 30);
    expect(motions[0]!.duration).toBe(0);
    await finishMotion();
  });
});
