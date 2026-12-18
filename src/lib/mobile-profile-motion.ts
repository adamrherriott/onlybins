import type { AnyRouter } from "@tanstack/react-router";
import { isCompactProfileLayout, isDiscoverProfilePair } from "./bin-profile-transition";

type Rect = Pick<DOMRect, "x" | "y" | "width" | "height">;
type Direction = "open" | "return";
const DURATION = 360;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function enabled(): boolean {
  return isCompactProfileLayout() && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function validRect(rect?: Rect): rect is Rect {
  return (
    !!rect &&
    [rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) &&
    rect.width > 0 &&
    rect.height > 0
  );
}

/** Start near the old photo's centre/size without stretching it or barely moving. */
export function mobilePhotoMotion(
  direction: Direction,
  target: Rect,
  source?: Rect,
): { x: number; y: number; scale: number } {
  const defaultY = direction === "open" ? 28 : -28;
  if (!validRect(source) || !validRect(target)) return { x: 0, y: defaultY, scale: 0.94 };
  const dx = source.x + source.width / 2 - (target.x + target.width / 2);
  const dy = source.y + source.height / 2 - (target.y + target.height / 2);
  const scale = clamp(
    Math.min(source.width / target.width, source.height / target.height),
    0.86,
    1.12,
  );
  return {
    x: clamp(dx, -80, 80),
    y: Math.abs(dy) < 24 ? defaultY : clamp(dy, -120, 120),
    scale: Math.abs(scale - 1) < 0.055 ? 0.94 : scale,
  };
}

type Pending = {
  path: string;
  binId: string;
  direction: Direction;
  source?: Rect;
};

/**
 * On compact screens the native shared-element transition can be imperceptible
 * or skipped. Animate the actual destination photo after the router commits,
 * independently of native page snapshot support. No image copy or network call.
 */
export function installMobileProfileMotion(router: Pick<AnyRouter, "subscribe">): void {
  if (typeof document === "undefined") return;
  let pending: Pending | undefined;
  let frame: number | undefined;
  let waitingForImage: (() => void) | undefined;
  let animations: Animation[] = [];

  function cancel() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    waitingForImage?.();
    waitingForImage = undefined;
    for (const animation of animations) animation.cancel();
    animations = [];
  }

  function animatePhoto(photo: HTMLImageElement, motion: Pending) {
    if (!photo.isConnected || !enabled() || typeof photo.animate !== "function") return;
    const target = photo.getBoundingClientRect();
    if (!validRect(target)) return;
    // Never pretend that a different next bin is the one just viewed.
    const source = photo.dataset["binTransitionPhoto"] === motion.binId ? motion.source : undefined;
    const { x, y, scale } = mobilePhotoMotion(motion.direction, target, source);
    const animation = photo.animate(
      [
        { transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`, opacity: 0.72 },
        { transform: "none", opacity: 1 },
      ],
      { duration: DURATION, easing: "cubic-bezier(.2,.75,.25,1)" },
    );
    animations.push(animation);
  }

  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", (event) => {
    if (event.matches) {
      pending = undefined;
      cancel();
    }
  });

  router.subscribe("onBeforeNavigate", ({ fromLocation, toLocation }) => {
    cancel();
    pending = undefined;
    if (!enabled() || !isDiscoverProfilePair(fromLocation, toLocation) || !fromLocation) return;
    const direction = fromLocation.pathname === "/" ? "open" : "return";
    const binId = (direction === "open" ? toLocation : fromLocation).state.onlybinsDiscoverProfile
      ?.binId;
    if (!binId) return;
    const photo = document.querySelector<HTMLImageElement>("[data-bin-transition-photo]");
    const source =
      photo?.dataset["binTransitionPhoto"] === binId ? photo.getBoundingClientRect() : undefined;
    pending = { path: toLocation.pathname, binId, direction, ...(source ? { source } : {}) };
  });

  router.subscribe("onResolved", ({ toLocation }) => {
    const motion = pending;
    pending = undefined;
    if (!motion || motion.path !== toLocation.pathname || !enabled()) return;

    // Let route commit and scroll restoration settle before measuring the new
    // image, but start the animation before the next browser paint.
    frame = requestAnimationFrame(() => {
      frame = undefined;
      if (!enabled()) return;
      const photo = document.querySelector<HTMLImageElement>("[data-bin-transition-photo]");
      const details = document.querySelector<HTMLElement>("[data-bin-transition-details]");
      if (
        motion.direction === "open" &&
        details?.dataset["binTransitionDetails"] === motion.binId &&
        typeof details.animate === "function"
      ) {
        animations.push(
          details.animate(
            [
              { opacity: 0.4, transform: "translateY(12px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 280, easing: "ease-out" },
          ),
        );
      }
      if (
        !photo ||
        (motion.direction === "open" && photo.dataset["binTransitionPhoto"] !== motion.binId)
      )
        return;
      if (photo.complete && photo.naturalWidth > 0) {
        animatePhoto(photo, motion);
      } else if (!photo.complete) {
        // Do not animate an empty photo box. Use the image's actual load event;
        // a timeout or a subsequent navigation cancels this one-shot listener.
        const cleanup = () => {
          clearTimeout(timer);
          photo.removeEventListener("load", reveal);
          if (waitingForImage === cleanup) waitingForImage = undefined;
        };
        const reveal = () => {
          cleanup();
          animatePhoto(photo, motion);
        };
        const timer = window.setTimeout(cleanup, 1200);
        waitingForImage = cleanup;
        photo.addEventListener("load", reveal, { once: true });
      }
    });
  });
}
