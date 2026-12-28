import { useCallback, useRef, type ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

type Props = ComponentPropsWithoutRef<"img"> & { onUnavailable?: () => void };

/** Keep the real SSR image and its existing size/source. Reveal only a genuinely delayed load. */
export function PhotoImage(props: Props) {
  return <PhotoImageSource key={props.src} {...props} />;
}

function PhotoImageSource({ className, src, onLoad, onError, onUnavailable, ...props }: Props) {
  const pending = useRef(false);
  const watch = useCallback(
    (node: HTMLImageElement | null) => {
      pending.current = !!node && !node.complete;
      if (node?.complete && !node.naturalWidth) onUnavailable?.();
    },
    [onUnavailable],
  );
  return (
    <img
      {...props}
      ref={watch}
      src={src}
      className={cn("ob-photo-image", className)}
      onLoad={(event) => {
        const image = event.currentTarget;
        if (
          pending.current &&
          image.naturalWidth > 0 &&
          typeof image.animate === "function" &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          image.animate([{ opacity: 0.65 }, { opacity: 1 }], {
            duration: 160,
            easing: "ease-out",
          });
        }
        pending.current = false;
        onLoad?.(event);
      }}
      onError={(event) => {
        pending.current = false;
        onUnavailable?.();
        onError?.(event);
      }}
    />
  );
}
