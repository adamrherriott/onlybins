import { describe, expect, it } from "vitest";
import {
  keyDecision,
  rankDiscoverBins,
  swipeDecision,
  swipeExitDuration,
  swipeReleaseVelocity,
  swipeReturnMotion,
  swipeTransformOffset,
} from "@/lib/voting";

describe("Discover decisions", () => {
  it("maps a right swipe to Love", () => {
    expect(swipeDecision(130, 10)).toBe("love");
  });
  it("maps a left swipe to Pass", () => {
    expect(swipeDecision(-130, 10)).toBe("pass");
  });
  it("uses the release direction after reversing a drag", () => {
    expect(swipeDecision(-135, 0)).toBe("pass");
  });
  it("snaps a short release back without a vote", () => {
    expect(swipeDecision(129, 0)).toBeNull();
    expect(swipeDecision(-129, 0)).toBeNull();
    expect(swipeDecision(110, 0)).toBeNull();
  });
  it("does not vote from taps or vertical scrolling", () => {
    expect(swipeDecision(20, 0)).toBeNull();
    expect(swipeDecision(140, 150)).toBeNull();
  });
  it("accepts a short decisive flick in either direction", () => {
    expect(swipeDecision(75, 8, 0.75)).toBe("love");
    expect(swipeDecision(-75, 8, -1.2)).toBe("pass");
  });
  it("rejects short, slow, reversing, and diagonal flicks", () => {
    expect(swipeDecision(74, 0, 3)).toBeNull();
    expect(swipeDecision(-74, 0, -3)).toBeNull();
    expect(swipeDecision(60, 0, 3)).toBeNull();
    expect(swipeDecision(100, 0, 0.74)).toBeNull();
    expect(swipeDecision(85, 0, -1.2)).toBeNull();
    expect(swipeDecision(85, 90, 2)).toBeNull();
  });
  it("maps right arrow to Love", () => {
    expect(keyDecision("ArrowRight")).toBe("love");
  });
  it("maps left arrow to Pass", () => {
    expect(keyDecision("ArrowLeft")).toBe("pass");
  });
  it("ignores unrelated keys", () => {
    expect(keyDecision("Tab")).toBeNull();
  });
});

describe("Swipe momentum", () => {
  const sample = (x: number, time: number, y = 0) => ({ x, y, time });
  it("uses recent motion instead of the entire drag", () => {
    expect(swipeReleaseVelocity([sample(0, 0), sample(10, 300), sample(70, 340)])).toBe(1.5);
    expect(swipeReleaseVelocity([sample(0, 0), sample(-60, 40), sample(-60, 50)])).toBe(-1.2);
  });
  it("discards stale motion after a pause and vertical or near-zero-time motion", () => {
    expect(swipeReleaseVelocity([sample(0, 0), sample(70, 40), sample(70, 160)])).toBe(0);
    expect(swipeReleaseVelocity([sample(0, 0), sample(50, 40, 80)])).toBe(0);
    expect(swipeReleaseVelocity([sample(0, 0), sample(50, 2)])).toBe(0);
    expect(swipeReleaseVelocity([])).toBe(0);
  });
  it("uses a bounded exit speed and does not accelerate against the release direction", () => {
    expect(swipeExitDuration(0)).toBe(360);
    expect(swipeExitDuration(1)).toBe(230);
    expect(swipeExitDuration(8)).toBe(140);
    expect(swipeExitDuration(-1)).toBe(360);
  });
});

describe("Swipe spring-back", () => {
  it("has no rebound for tiny movements and a restrained rebound for larger swipes", () => {
    expect(swipeReturnMotion(0)).toEqual({ duration: 0, rebound: 0 });
    expect(swipeReturnMotion(8).rebound).toBe(0);
    expect(swipeReturnMotion(60)).toEqual({ duration: 262, rebound: -6 });
    expect(swipeReturnMotion(-60)).toEqual({ duration: 262, rebound: 6 });
    expect(swipeReturnMotion(500)).toEqual({ duration: 320, rebound: -8 });
  });
  it("reads the computed translation and inline pose", () => {
    expect(swipeTransformOffset("matrix(1, 0, 0, 1, -34.5, 0)")).toBe(-34.5);
    expect(swipeTransformOffset("matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 22, 0, 0, 1)")).toBe(
      22,
    );
    expect(swipeTransformOffset("translate3d(16.5px, 0, 0) rotate(1deg)")).toBe(16.5);
    expect(swipeTransformOffset("none")).toBe(0);
  });
});

describe("Discover session order", () => {
  const bins = Array.from({ length: 125 }, (_, index) => ({ id: String(index) }));

  it("keeps the same relative order when refreshed after voting", async () => {
    const order = await rankDiscoverBins(bins, "session-one");
    const voted = order[0];
    expect(voted).toBeDefined();
    const refreshed = bins.filter((bin) => bin !== voted).reverse();
    expect(await rankDiscoverBins(refreshed, "session-one")).toEqual(order.slice(1));
  });

  it("considers the whole collection and changes the order for a fresh session", async () => {
    const first = await rankDiscoverBins(bins, "session-one");
    const second = await rankDiscoverBins(bins, "session-two");
    expect(first).toHaveLength(bins.length);
    expect(new Set(first)).toEqual(new Set(bins));
    expect(first.slice(0, 40).some((bin) => Number(bin.id) >= 100)).toBe(true);
    expect(second).not.toEqual(first);
  });
});
