import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { canWarmRoute, useRouteChunkWarmup } from "@/hooks/use-route-chunk-warmup";

const fixture = vi.hoisted(() => ({
  loadRouteChunk: vi.fn(),
  preloadRoute: vi.fn(),
  routesById: { "/map": { id: "/map" }, "/admin": { id: "/admin" } },
}));
vi.mock("@tanstack/react-router", () => ({ useRouter: () => fixture }));

function Links() {
  const warm = useRouteChunkWarmup();
  return (
    <>
      <a href="/map" {...warm("/map")}>
        Map
      </a>
      <a href="/admin" {...warm("/admin")}>
        Admin
      </a>
    </>
  );
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("public code warmup", () => {
  it("waits for deliberate focus and never invokes a loader or private route", () => {
    vi.useFakeTimers();
    render(<Links />);
    fireEvent.focus(screen.getByRole("link", { name: "Map" }));
    vi.advanceTimersByTime(179);
    expect(fixture.loadRouteChunk).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(fixture.loadRouteChunk).toHaveBeenCalledExactlyOnceWith(fixture.routesById["/map"]);
    fireEvent.focus(screen.getByRole("link", { name: "Admin" }));
    vi.advanceTimersByTime(200);
    expect(fixture.loadRouteChunk).toHaveBeenCalledTimes(1);
    expect(fixture.preloadRoute).not.toHaveBeenCalled();
  });

  it("cancels brief focus and pending work on unmount", () => {
    vi.useFakeTimers();
    const { unmount } = render(<Links />);
    const map = screen.getByRole("link", { name: "Map" });
    fireEvent.focus(map);
    fireEvent.blur(map);
    vi.advanceTimersByTime(200);
    expect(fixture.loadRouteChunk).not.toHaveBeenCalled();
    fireEvent.focus(map);
    unmount();
    vi.advanceTimersByTime(200);
    expect(fixture.loadRouteChunk).not.toHaveBeenCalled();
  });

  it("skips offline, Save-Data and slow connections", () => {
    expect(canWarmRoute(undefined, false)).toBe(false);
    expect(canWarmRoute({ saveData: true, effectiveType: "4g" }, true)).toBe(false);
    for (const effectiveType of ["slow-2g", "2g", "3g"])
      expect(canWarmRoute({ effectiveType }, true)).toBe(false);
    expect(canWarmRoute({ effectiveType: "4g" }, true)).toBe(true);
  });
});
