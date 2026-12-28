import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Switch } from "@/components/ui/switch";

afterEach(cleanup);

describe("shared switch", () => {
  it("uses a separate decorative track and thumb inside the labelled button target", () => {
    render(
      <label>
        Preference
        <Switch defaultChecked />
      </label>,
    );
    const control = screen.getByRole("switch", { name: "Preference" });
    expect(control).toHaveClass("ob-switch");
    expect(control).toHaveAttribute("type", "button");
    expect(control).toBeChecked();
    const track = control.querySelector(".ob-switch-track");
    expect(track).toHaveAttribute("aria-hidden", "true");
    expect(track?.querySelector(".ob-switch-thumb")).toBeInTheDocument();
    fireEvent.click(control);
    expect(control).not.toBeChecked();
  });

  it("preserves controlled state, reports the next value and does not activate when disabled", () => {
    const change = vi.fn();
    const { rerender } = render(
      <Switch aria-label="Preference" checked={false} onCheckedChange={change} />,
    );
    const control = screen.getByRole("switch", { name: "Preference" });
    fireEvent.click(control);
    expect(change).toHaveBeenCalledExactlyOnceWith(true);
    expect(control).not.toBeChecked();
    rerender(<Switch aria-label="Preference" checked disabled onCheckedChange={change} />);
    expect(control).toBeChecked();
    expect(control).toBeDisabled();
    fireEvent.click(control);
    expect(change).toHaveBeenCalledTimes(1);
  });
});

it("stretches only after the actual state changes and honours reduced motion", () => {
  const animate = vi.fn(() => ({ cancel: vi.fn() }));
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: animate });
  const motion = vi.spyOn(window, "matchMedia");
  try {
    const { rerender } = render(<Switch aria-label="Animated preference" checked={false} />);
    expect(animate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("switch"));
    expect(animate).not.toHaveBeenCalled();
    rerender(<Switch aria-label="Animated preference" checked />);
    expect(animate).toHaveBeenCalledTimes(1);
    motion.mockReturnValue({ matches: true } as MediaQueryList);
    rerender(<Switch aria-label="Animated preference" checked={false} />);
    expect(animate).toHaveBeenCalledTimes(1);
  } finally {
    cleanup();
    motion.mockRestore();
    if (original) Object.defineProperty(HTMLElement.prototype, "animate", original);
    else Reflect.deleteProperty(HTMLElement.prototype, "animate");
  }
});
