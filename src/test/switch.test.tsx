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
