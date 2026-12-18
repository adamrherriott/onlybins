import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HapticPreferences } from "@/components/haptic-preferences";
import {
  hapticsEnabled,
  setHapticsEnabled,
  supportsHaptics,
  triggerAchievementHaptic,
  triggerHaptic,
} from "@/lib/haptics";

const vibrate = vi.fn<(pattern: number | number[]) => boolean>();
const vibrationDescriptor = Object.getOwnPropertyDescriptor(navigator, "vibrate");
const activationDescriptor = Object.getOwnPropertyDescriptor(navigator, "userActivation");

// Keep each test beyond the previous test's vibration/cooldown window.
let testTime = Date.now();
beforeEach(() => {
  testTime += 60_000;
  vi.spyOn(Date, "now").mockReturnValue(testTime);
  localStorage.clear();
  vibrate.mockReset().mockReturnValue(true);
  Object.defineProperty(navigator, "vibrate", { configurable: true, value: vibrate });
  Object.defineProperty(navigator, "userActivation", {
    configurable: true,
    value: { hasBeenActive: true },
  });
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (vibrationDescriptor) Object.defineProperty(navigator, "vibrate", vibrationDescriptor);
  else Reflect.deleteProperty(navigator, "vibrate");
  if (activationDescriptor)
    Object.defineProperty(navigator, "userActivation", activationDescriptor);
  else Reflect.deleteProperty(navigator, "userActivation");
  localStorage.clear();
});

describe("Haptic feedback", () => {
  it.each([
    ["love", 60],
    ["pass", 35],
    ["date", [50, 60, 65]],
    ["achievement", [50, 60, 50, 60, 80]],
    ["upload", 100],
    ["test", 250],
  ] as const)("uses the agreed pattern for %s", (event, pattern) => {
    expect(triggerHaptic(event)).toBe(true);
    expect(vibrate).toHaveBeenCalledExactlyOnceWith(pattern);
  });

  it("defaults to on and remembers the switch on the device", () => {
    const first = render(<HapticPreferences />);
    expect(screen.getByRole("switch", { name: "Haptic feedback" })).toBeChecked();
    fireEvent.click(screen.getByRole("switch", { name: "Haptic feedback" }));
    expect(hapticsEnabled()).toBe(false);
    expect(triggerHaptic("love")).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
    first.unmount();

    render(<HapticPreferences />);
    const control = screen.getByRole("switch", { name: "Haptic feedback" });
    expect(control).not.toBeChecked();
    fireEvent.click(control);
    expect(hapticsEnabled()).toBe(true);
    expect(triggerHaptic("love")).toBe(true);
  });

  it("allows a direct test without a vote and reports the browser response honestly", () => {
    render(<HapticPreferences />);
    const button = screen.getByRole("button", { name: "Test vibration" });
    fireEvent.click(button);
    expect(vibrate).toHaveBeenCalledExactlyOnceWith(250);
    expect(screen.getByRole("status")).toHaveTextContent("Vibration requested");
    vibrate.mockReturnValue(false);
    fireEvent.click(button);
    expect(screen.getByRole("status")).toHaveTextContent("Vibration couldn’t start");
    fireEvent.click(screen.getByRole("switch", { name: "Haptic feedback" }));
    expect(button).toBeDisabled();
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.click(button);
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  it("honours the switch even without storage access", () => {
    const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage unavailable");
    });
    setHapticsEnabled(false);
    expect(triggerHaptic("love")).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
    write.mockRestore();
    setHapticsEnabled(true);
    expect(triggerHaptic("love")).toBe(true);
  });

  it("does not vibrate on unsupported browsers and explains why", () => {
    Reflect.deleteProperty(navigator, "vibrate");
    expect(supportsHaptics()).toBe(false);
    expect(triggerHaptic("love")).toBe(false);
    render(<HapticPreferences />);
    expect(screen.getByText(/Vibration feedback isn’t supported/)).toBeVisible();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("button", { name: "Test vibration" })).toBeNull();
  });

  it("does not vibrate in a hidden tab or before user interaction", () => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    expect(triggerHaptic("upload")).toBe(false);
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    Object.defineProperty(navigator, "userActivation", {
      configurable: true,
      value: { hasBeenActive: false },
    });
    expect(triggerHaptic("achievement")).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("ignores hardware/browser errors rather than failing a successful action", () => {
    vibrate.mockImplementation(() => {
      throw new Error("Not allowed");
    });
    expect(triggerHaptic("love")).toBe(false);
    vibrate.mockReturnValue(false);
    expect(triggerHaptic("pass")).toBe(false);
  });

  it("prioritises a new achievement without delaying normal confirmed actions", () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    expect(triggerHaptic("love")).toBe(true);
    clock.mockReturnValue(now + 10);
    triggerAchievementHaptic("priority-member", [
      { slug: "first", earned: new Date(now).toISOString(), new: true },
    ]);
    expect(vibrate.mock.calls).toEqual([[60], [[50, 60, 50, 60, 80]]]);
    clock.mockReturnValue(now + 309);
    for (const event of ["love", "pass", "date", "upload"] as const) {
      expect(triggerHaptic(event)).toBe(false);
    }
    expect(vibrate).toHaveBeenCalledTimes(2);
    clock.mockReturnValue(now + 310);
    expect(triggerHaptic("pass")).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(35);
  });

  it("does not suppress action feedback if the browser rejects the achievement", () => {
    vibrate.mockReturnValueOnce(false);
    expect(triggerHaptic("achievement")).toBe(false);
    expect(triggerHaptic("love")).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(60);
  });

  it("celebrates grouped achievements once and suppresses repeat or rapid successive awards", () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    const award = (slug: string) => ({ slug, earned: new Date(now).toISOString(), new: true });
    const first = [award("first"), award("second"), award("third")];
    triggerAchievementHaptic("member", first);
    triggerAchievementHaptic("member", [...first]);
    expect(vibrate).toHaveBeenCalledExactlyOnceWith([50, 60, 50, 60, 80]);

    clock.mockReturnValue(now + 1000);
    const next = award("fourth");
    triggerAchievementHaptic("member", [...first, next]);
    expect(vibrate).toHaveBeenCalledTimes(1);

    clock.mockReturnValue(now + 6000);
    triggerAchievementHaptic("member", [next, { ...award("historical"), new: false }]);
    expect(vibrate).toHaveBeenCalledTimes(1);
    setHapticsEnabled(false);
    const muted = award("muted");
    triggerAchievementHaptic("member", [muted]);
    setHapticsEnabled(true);
    triggerAchievementHaptic("member", [muted]);
    expect(vibrate).toHaveBeenCalledTimes(1);
    triggerAchievementHaptic("member", [award("fifth")]);
    expect(vibrate).toHaveBeenCalledTimes(2);
  });
});
