import * as React from "react";
import * as SwitchPrimitives from "@radix-ui/react-switch";

import { cn } from "@/lib/utils";

const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, checked, defaultChecked, onCheckedChange, ...props }, ref) => {
  const [uncontrolled, setUncontrolled] = React.useState(defaultChecked ?? false);
  const current = checked ?? uncontrolled;
  const previous = React.useRef(current);
  const visual = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    if (current === previous.current) return;
    previous.current = current;
    if (!visual.current?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const animation = visual.current.animate(
      [
        { transform: "scaleX(1)" },
        { transform: "scaleX(1.18)", offset: 0.45 },
        { transform: "scaleX(1)" },
      ],
      { duration: 200, easing: "ease-in-out" },
    );
    return () => animation.cancel();
  }, [current]);

  return (
    <SwitchPrimitives.Root
      className={cn("peer ob-switch", className)}
      {...props}
      {...(checked === undefined ? {} : { checked })}
      {...(defaultChecked === undefined ? {} : { defaultChecked })}
      onCheckedChange={(next) => {
        if (checked === undefined) setUncontrolled(next);
        onCheckedChange?.(next);
      }}
      ref={ref}
    >
      <span className="ob-switch-track" aria-hidden="true">
        <SwitchPrimitives.Thumb className="ob-switch-thumb">
          <span className="ob-switch-thumb-visual" ref={visual} />
        </SwitchPrimitives.Thumb>
      </span>
    </SwitchPrimitives.Root>
  );
});
Switch.displayName = SwitchPrimitives.Root.displayName;

export { Switch };
