import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useReflowMotion } from "@/hooks/use-reflow-motion";

const animate = vi.fn(() => ({ cancel: vi.fn(), onfinish: null }));
function Fixture() {
  const [ids, setIds] = useState(["a", "b", "c"]);
  const motion = useReflowMotion<HTMLUListElement>(ids);
  function change(next: string[], intentional: boolean) {
    if (intentional) motion.capture(next);
    setIds(next);
  }
  return (
    <>
      <button onClick={() => change(["b", "c", "a"], true)}>Sort</button>
      <button onClick={() => change(["b", "c"], true)}>Remove</button>
      <button onClick={() => change(["c", "b"], false)}>Refresh</button>
      <ul ref={motion.root}>
        {ids.map((id) => (
          <li data-reflow-id={id} key={id}>
            {id}
          </li>
        ))}
      </ul>
    </>
  );
}

beforeEach(() => {
  animate.mockClear();
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: animate });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const index = Array.from(this.parentElement?.children ?? []).indexOf(this);
    return {
      left: 0,
      top: index * 50,
      width: 100,
      height: 50,
      bottom: (index + 1) * 50,
    } as DOMRect;
  });
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  vi.restoreAllMocks();
});

it("animates surviving rows only after explicit reorder or removal, with final DOM order", () => {
  render(<Fixture />);
  expect(animate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Sort"));
  expect(screen.getAllByRole("listitem").map((row) => row.textContent)).toEqual(["b", "c", "a"]);
  expect(animate).toHaveBeenCalledTimes(3);
  animate.mockClear();
  fireEvent.click(screen.getByText("Refresh"));
  expect(animate).not.toHaveBeenCalled();
});

it("removes without keeping a ghost, animating the two remaining items", () => {
  render(<Fixture />);
  fireEvent.click(screen.getByText("Remove"));
  expect(screen.getAllByRole("listitem").map((row) => row.textContent)).toEqual(["b", "c"]);
  expect(animate).toHaveBeenCalledTimes(2);
});

it("skips motion for reduced-motion users", () => {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: true,
        media: query,
      }) as MediaQueryList,
  );
  render(<Fixture />);
  fireEvent.click(screen.getByText("Sort"));
  expect(animate).not.toHaveBeenCalled();
  expect(screen.getAllByRole("listitem").map((row) => row.textContent)).toEqual(["b", "c", "a"]);
});
