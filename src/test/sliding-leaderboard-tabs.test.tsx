import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SlidingLeaderboardTabs } from "@/components/sliding-leaderboard-tabs";
import { Button } from "@/components/ui/button";

const choices = ["Bin Lover", "Love Shared", "Most loved", "Most bins"];
type Bounds = { offsetLeft: number; offsetTop: number; offsetWidth: number; offsetHeight: number };
let geometry: Record<string, Bounds>;
let resize: ResizeObserverCallback;
const disconnect = vi.fn();
const observe = vi.fn();

function Group({ selected: initial = choices[0] }: { selected?: string }) {
  const [selected, setSelected] = useState(initial);
  return (
    <SlidingLeaderboardTabs label="Rank Binfluencers by" selected={selected}>
      {choices.map((choice) => (
        <Button
          key={choice}
          variant={selected === choice ? "default" : "outline"}
          aria-pressed={selected === choice}
          onClick={() => setSelected(choice)}
        >
          {choice}
        </Button>
      ))}
    </SlidingLeaderboardTabs>
  );
}

beforeEach(() => {
  geometry = Object.fromEntries(
    choices.map((choice, i) => [
      choice,
      {
        offsetLeft: 4 + (i % 2) * 164,
        offsetTop: 4 + Math.floor(i / 2) * 48,
        offsetWidth: 160,
        offsetHeight: 44,
      },
    ]),
  );
  for (const key of ["offsetLeft", "offsetTop", "offsetWidth", "offsetHeight"] as const) {
    vi.spyOn(HTMLElement.prototype, key, "get").mockImplementation(function (this: HTMLElement) {
      return geometry[this.textContent ?? ""]?.[key] ?? 0;
    });
  }
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: ResizeObserverCallback) {
        resize = callback;
      }
      observe = observe;
      disconnect = disconnect;
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Sliding leaderboard tabs", () => {
  it("uses one decorative indicator and keeps the pressed state and focus on the actual button", () => {
    render(<Group />);
    const group = screen.getByRole("group", { name: "Rank Binfluencers by" });
    const indicator = group.querySelector<HTMLElement>(".ob-tab-indicator")!;
    expect(indicator).toHaveAttribute("aria-hidden", "true");
    expect(indicator.style.transform).toBe("translate3d(4px, 4px, 0)");
    const target = within(group).getByRole("button", { name: "Most bins" });
    target.focus();
    fireEvent.click(target);
    expect(target).toHaveFocus();
    expect(target).toHaveAttribute("aria-pressed", "true");
    expect(within(group).getByRole("button", { name: "Bin Lover" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(group.querySelector(".ob-tab-indicator")).toBe(indicator);
    expect(indicator.style.transform).toBe("translate3d(168px, 52px, 0)");
    expect(indicator.style.height).toBe("44px");
  });

  it("re-measures the same selected option when the layout changes from a grid to a wide row", () => {
    const { unmount } = render(<Group selected="Most bins" />);
    const indicator = document.querySelector<HTMLElement>(".ob-tab-indicator")!;
    geometry["Most bins"] = { offsetLeft: 344, offsetTop: 4, offsetWidth: 107, offsetHeight: 36 };
    act(() => resize([], {} as ResizeObserver));
    expect(indicator.style.transform).toBe("translate3d(344px, 4px, 0)");
    expect(indicator.style.width).toBe("107px");
    expect(indicator.style.height).toBe("36px");
    expect(observe).toHaveBeenCalledTimes(5);
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it("retains the normal pressed button before hydration or if its geometry is unavailable", () => {
    const markup = renderToString(<Group />);
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain("bg-primary");
    expect(markup).not.toContain("ob-tab-indicator");
    geometry["Bin Lover"]!.offsetWidth = 0;
    render(<Group />);
    expect(document.querySelector(".ob-tab-indicator")).toBeNull();
    expect(screen.getByRole("button", { name: "Bin Lover" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("responds to resize even when ResizeObserver is unavailable", () => {
    vi.stubGlobal("ResizeObserver", undefined);
    render(<Group />);
    geometry["Bin Lover"]!.offsetWidth = 92;
    act(() => window.dispatchEvent(new Event("resize")));
    expect(document.querySelector<HTMLElement>(".ob-tab-indicator")?.style.width).toBe("92px");
  });
});
