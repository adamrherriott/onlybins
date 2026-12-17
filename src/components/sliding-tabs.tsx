import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type IndicatorBounds = { x: number; y: number; width: number; height: number };

/** A single highlight that follows the real control geometry, including wrapped mobile rows. */
export function SlidingTabs({
  label,
  selected,
  className,
  as = "div",
  children,
}: {
  label: string;
  selected: string | undefined;
  className?: string;
  as?: "div" | "nav";
  children: ReactNode;
}) {
  const group = useRef<HTMLElement>(null);
  const [bounds, setBounds] = useState<IndicatorBounds | null>(null);

  useLayoutEffect(() => {
    const element = group.current;
    if (!element) return;
    const measure = () => {
      const button = element.querySelector<HTMLElement>(
        as === "nav" ? 'a[aria-current="page"]' : 'button[aria-pressed="true"]',
      );
      const next =
        button && button.offsetWidth > 0 && button.offsetHeight > 0
          ? {
              x: button.offsetLeft,
              y: button.offsetTop,
              width: button.offsetWidth,
              height: button.offsetHeight,
            }
          : null;
      setBounds((old) =>
        old &&
        next &&
        old.x === next.x &&
        old.y === next.y &&
        old.width === next.width &&
        old.height === next.height
          ? old
          : next,
      );
    };
    measure();
    // Font loading, responsive grids and orientation changes can all alter the button geometry.
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element
      .querySelectorAll(as === "nav" ? "a" : "button")
      .forEach((button) => observer.observe(button));
    return () => observer.disconnect();
  }, [selected, as]);

  const Tag = as;
  return (
    <Tag
      ref={(element) => {
        group.current = element;
      }}
      className={cn("period-tabs ob-sliding-tabs", className)}
      role={as === "div" ? "group" : undefined}
      aria-label={label}
      data-indicator-ready={bounds ? "" : undefined}
    >
      {bounds && (
        <span
          aria-hidden="true"
          className="ob-tab-indicator"
          style={{
            width: bounds.width,
            height: bounds.height,
            transform: `translate3d(${bounds.x}px, ${bounds.y}px, 0)`,
          }}
        />
      )}
      {children}
    </Tag>
  );
}
