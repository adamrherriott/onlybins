import type { AnyRouter } from "@tanstack/react-router";
import { linkedProfilePair, type LinkedProfileEntry } from "./bin-profile-transition";
import { mobilePhotoMotion } from "./mobile-profile-motion";

type Rect = Pick<DOMRect, "x" | "y" | "width" | "height">;
type Direction = "open" | "return";
type Pending = { entry: LinkedProfileEntry; direction: Direction; source?: Rect };

function enabled() {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function linkedPhoto(entry: LinkedProfileEntry): HTMLImageElement | undefined {
  for (const element of document.querySelectorAll<HTMLElement>(
    "[data-linked-bin][data-linked-source]",
  )) {
    if (
      element.dataset["linkedBin"] !== entry.binId ||
      element.dataset["linkedSource"] !== entry.source
    )
      continue;
    const image = element.querySelector("img");
    if (image && image.getBoundingClientRect().width > 0) return image;
  }
  return undefined;
}

function profilePhoto(id: string) {
  return Array.from(
    document.querySelectorAll<HTMLImageElement>("[data-linked-profile-photo]"),
  ).find((image) => image.dataset["linkedProfilePhoto"] === id);
}

/** Reuse the Discover motion on actual linked photos, without cloning images or remounting screens. */
export function installLinkedProfileMotion(router: Pick<AnyRouter, "subscribe">) {
  if (typeof document === "undefined") return;
  let pending: Pending | undefined;
  let frame: number | undefined;
  let observer: MutationObserver | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let removeLoad: (() => void) | undefined;
  let animations: Animation[] = [];

  function stopWaiting() {
    observer?.disconnect();
    observer = undefined;
    if (timeout !== undefined) clearTimeout(timeout);
    timeout = undefined;
    removeLoad?.();
    removeLoad = undefined;
  }
  function cancel() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    stopWaiting();
    animations.forEach((animation) => animation.cancel());
    animations = [];
    pending = undefined;
  }
  function reveal(photo: HTMLImageElement, motion: Pending) {
    if (!enabled() || !photo.isConnected || typeof photo.animate !== "function") return;
    const target = photo.getBoundingClientRect();
    if (!target.width || !target.height) return;
    const { x, y, scale: baseScale } = mobilePhotoMotion(motion.direction, target, motion.source);
    // Thumbnails can be much smaller than the Discover photo. Let them expand
    // further, but bound the motion so off-screen list rows never fly across the screen.
    const ratio = motion.source
      ? Math.min(motion.source.width / target.width, motion.source.height / target.height)
      : 1;
    const scale =
      ratio < 0.86 ? Math.max(0.45, ratio) : ratio > 1.12 ? Math.min(1.35, ratio) : baseScale;
    animations.push(
      photo.animate(
        [
          { transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`, opacity: 0.72 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 360, easing: "cubic-bezier(.2,.75,.25,1)" },
      ),
    );
  }

  router.subscribe("onBeforeNavigate", ({ fromLocation, toLocation }) => {
    cancel();
    if (!enabled()) return;
    const pair = linkedProfilePair(fromLocation, toLocation);
    if (!pair) return;
    const source =
      pair.direction === "open" ? linkedPhoto(pair.entry) : profilePhoto(pair.entry.binId);
    const sourceRect =
      source?.complete && source.naturalWidth > 0 ? source.getBoundingClientRect() : undefined;
    pending = { ...pair, ...(sourceRect ? { source: sourceRect } : {}) };
  });

  router.subscribe("onResolved", ({ toLocation }) => {
    const motion = pending;
    pending = undefined;
    if (!motion || !enabled()) return;
    const expected =
      motion.direction === "open"
        ? `/bin/${encodeURIComponent(motion.entry.binId)}`
        : motion.entry.origin;
    if (toLocation.pathname.replace(/\/$/, "") !== expected.replace(/\/$/, "")) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      let detailsAnimated = false;
      const find = () => {
        if (!enabled()) {
          stopWaiting();
          return;
        }
        if (motion.direction === "open" && !detailsAnimated) {
          const details = Array.from(
            document.querySelectorAll<HTMLElement>("[data-linked-profile-details]"),
          ).find((element) => element.dataset["linkedProfileDetails"] === motion.entry.binId);
          if (details && typeof details.animate === "function") {
            detailsAnimated = true;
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
        }
        const photo =
          motion.direction === "open"
            ? profilePhoto(motion.entry.binId)
            : linkedPhoto(motion.entry);
        if (!photo) return;
        if (photo.complete && photo.naturalWidth > 0) {
          stopWaiting();
          reveal(photo, motion);
        } else if (!photo.complete && !removeLoad) {
          const onLoad = () => {
            stopWaiting();
            reveal(photo, motion);
          };
          photo.addEventListener("load", onLoad, { once: true });
          removeLoad = () => photo.removeEventListener("load", onLoad);
        }
      };
      // A return may initially render a skeleton while the map or collection reloads.
      observer = new MutationObserver(find);
      observer.observe(document.body, { childList: true, subtree: true });
      timeout = setTimeout(stopWaiting, 1800);
      find();
    });
  });
}
