import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnimatedScore } from "@/components/animated-score";
import { formatScore, scoreAt, useScoreGroup } from "@/hooks/use-score-motion";
import { BinProfileScores } from "@/components/bin-profile-scores";
import { parseBinScores } from "@/lib/bin-scores";

const callbacks = new Map<number, FrameRequestCallback>();
let nextFrame = 0,
  reduced = false;
function frame(time: number) {
  act(() => {
    const current = [...callbacks.values()];
    callbacks.clear();
    current.forEach((cb) => cb(time));
  });
}
function Group({
  value,
  revision = 1,
  scope = "board",
  windowKey = "week1",
  settled = true,
}: {
  value: number;
  revision?: number;
  scope?: string;
  windowKey?: string;
  settled?: boolean;
}) {
  const ref = useScoreGroup(scope, revision, settled, false, windowKey);
  return (
    <div ref={ref}>
      <AnimatedScore id="points" value={value} digits={1} />
    </div>
  );
}
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  callbacks.clear();
  nextFrame = 0;
  reduced = false;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    callbacks.set(++nextFrame, cb);
    return nextFrame;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
    callbacks.delete(id);
  });
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: reduced,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList,
  );
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});
describe("animated scores", () => {
  it("preserves UK formatting, half points, percentages and decrementing values", () => {
    expect(formatScore(1234.5, 1)).toBe("1,234.5");
    expect(formatScore(56, 0, "%")).toBe("56%");
    expect(scoreAt(10, -2, 0)).toBe(10);
    expect(scoreAt(10, -2, 0.5)).toBeLessThan(10);
    expect(scoreAt(10, -2, 1)).toBe(-2);
  });
  it("starts static, then counts from the last viewed score on a return visit and finishes accurately", () => {
    const first = render(<Group value={10} />);
    expect(callbacks.size).toBe(0);
    first.unmount();
    const second = render(<Group value={20.5} />);
    const visual = second.container.querySelector("[data-score-visual]")!;
    const final = second.container.querySelector("[data-score-final]")!;
    expect(visual).toHaveTextContent("10");
    expect(visual).toHaveAttribute("aria-hidden", "true");
    expect(final).toHaveTextContent("20.5");
    frame(0);
    frame(275);
    expect(Number(visual.textContent)).toBeGreaterThan(10);
    expect(Number(visual.textContent)).toBeLessThan(20.5);
    frame(550);
    expect(visual).toBeEmptyDOMElement();
    expect(second.container.querySelector("[data-score-animating]")).toBeNull();
    second.unmount();
    render(<Group value={20.5} />);
    expect(callbacks.size).toBe(0);
  });
  it("updates on a settled refresh even if the row order is unchanged", () => {
    const view = render(<Group value={4} />);
    view.rerender(<Group value={8} revision={2} settled={false} />);
    expect(callbacks.size).toBe(0);
    view.rerender(<Group value={8} revision={2} />);
    expect(view.container.querySelector("[data-score-visual]")).toHaveTextContent("4");
    view.unmount();
    expect(callbacks.size).toBe(0);
  });
  it("does not animate another view, new calendar period or reduced-motion preference", () => {
    const view = render(<Group value={4} />);
    view.rerender(<Group value={10} revision={2} windowKey="week2" />);
    expect(callbacks.size).toBe(0);
    reduced = true;
    view.rerender(<Group value={12} revision={3} windowKey="week2" />);
    expect(callbacks.size).toBe(0);
    reduced = false;
    view.rerender(<Group value={12} revision={4} windowKey="week2" />);
    expect(callbacks.size).toBe(0);
    view.rerender(<Group value={1} revision={5} scope="different" />);
    expect(callbacks.size).toBe(0);
  });
  it("displays each approved-bin aggregate without inventing missing scores", () => {
    expect(parseBinScores({ loves: 5, passes: 2, datingWins: 3, voter: "private" })).toEqual({
      loves: 5,
      passes: 2,
      datingWins: 3,
    });
    expect(parseBinScores({ loves: 0, passes: -1, datingWins: 3 })).toBeNull();
    expect(parseBinScores({ loves: 5 })).toBeNull();
    const view = render(
      <BinProfileScores
        id="one"
        scores={{ loves: 5, passes: 2, datingWins: 3 }}
        revision={1}
        settled
      />,
    );
    expect(view.container).toHaveTextContent("All-time scores");
    expect(view.container).toHaveTextContent("Loves5");
    expect(view.container).toHaveTextContent("Passes2");
    expect(view.container).toHaveTextContent("Dating wins3");
    view.rerender(<BinProfileScores id="one" scores={null} revision={2} settled />);
    expect(view.container).toBeEmptyDOMElement();
  });
});
