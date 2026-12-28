import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  [undefined, undefined, false],
  ["false", "false", false],
  ["false", "true", true],
  ["true", "false", true],
] as const)("checks pin writes for isolated=%s and pins=%s", async (isolated, pins, enabled) => {
  vi.stubEnv("VITE_ONLYBINS_ISOLATED_TEST", isolated);
  vi.stubEnv("VITE_ONLYBINS_PRECISE_PINS", pins);
  const { precisePinsEnabled, writePin } = await import("@/lib/map-pins");
  expect(precisePinsEnabled).toBe(enabled);
  if (enabled) {
    expect(writePin([0, 5])).toEqual({ pin_longitude: 0, pin_latitude: 5 });
    expect(writePin(null)).toEqual({ pin_longitude: null, pin_latitude: null });
  } else {
    expect(writePin(null)).toEqual({});
    expect(() => writePin([0, 5])).toThrow(/town only/);
  }
});
