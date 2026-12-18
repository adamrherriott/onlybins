import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HoldToConfirm } from "@/components/hold-to-confirm";

function setup() {
  const confirm = vi.fn();
  const view = render(
    <HoldToConfirm label="Hold to delete" confirmation="Delete permanently?" onConfirm={confirm} />,
  );
  const button = screen.getByRole("button", { name: "Hold to delete" });
  vi.spyOn(button, "getBoundingClientRect").mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    right: 150,
    top: 0,
    bottom: 44,
    width: 150,
    height: 44,
    toJSON: () => ({}),
  });
  const point = { pointerId: 1, button: 0, clientX: 10, clientY: 10 };
  return { confirm, view, button, point };
}
beforeEach(() => {
  vi.useFakeTimers();
  // jsdom does not implement PointerEvent; retain mouse coordinates plus pointer identity.
  vi.stubGlobal(
    "PointerEvent",
    class extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
      }
    },
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("hold to confirm", () => {
  it("confirms once only after a full hold and release", () => {
    const { confirm, button, point } = setup();
    fireEvent.pointerDown(button, point);
    act(() => vi.advanceTimersByTime(1000));
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.pointerUp(button, point);
    fireEvent.click(button, { detail: 1 });
    expect(confirm).toHaveBeenCalledOnce();
  });
  it("never confirms a short tap", () => {
    const { confirm, button, point } = setup();
    fireEvent.pointerDown(button, point);
    act(() => vi.advanceTimersByTime(999));
    fireEvent.pointerUp(button, point);
    fireEvent.click(button, { detail: 1 });
    act(() => vi.advanceTimersByTime(1000));
    expect(confirm).not.toHaveBeenCalled();
  });
  it("cancels when the pointer leaves, even after reaching the threshold", () => {
    const { confirm, button, point } = setup();
    fireEvent.pointerDown(button, point);
    act(() => vi.advanceTimersByTime(1000));
    fireEvent.pointerMove(button, { ...point, clientX: 200 });
    fireEvent.pointerUp(button, point);
    expect(confirm).not.toHaveBeenCalled();
  });
  it("cancels on scroll or interrupted gesture", () => {
    const { confirm, button, point } = setup();
    fireEvent.pointerDown(button, point);
    fireEvent.pointerCancel(button, point);
    act(() => vi.advanceTimersByTime(1000));
    fireEvent.pointerUp(button, point);
    expect(confirm).not.toHaveBeenCalled();
  });
  it("keeps a deliberate keyboard and assistive alternative", () => {
    const { confirm, button } = setup();
    const prompt = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(button, { detail: 0 });
    expect(confirm).not.toHaveBeenCalled();
    prompt.mockReturnValue(true);
    fireEvent.click(button, { detail: 0 });
    expect(confirm).toHaveBeenCalledOnce();
  });
});
