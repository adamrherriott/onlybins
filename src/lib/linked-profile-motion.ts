import type { AnyRouter } from "@tanstack/react-router";
import {
  linkedProfilePair,
  linkedSourcePhoto,
  type LinkedProfileEntry,
} from "./bin-profile-transition";

type Rect = Pick<DOMRect, "x" | "y" | "width" | "height">;
type Direction = "open" | "return";
type Pending = { entry: LinkedProfileEntry; direction: Direction };
const DURATION = 280;

function enabled() {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function profilePhoto(id: string) {
  return Array.from(
    document.querySelectorAll<HTMLImageElement>("[data-linked-profile-photo]"),
  ).find((image) => image.dataset["linkedProfilePhoto"] === id);
}

function profileStage(id: string) {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-linked-profile-stage]")).find(
    (element) => element.dataset["linkedProfileStage"] === id,
  );
}

export function photoFrame(rect: Rect, radius: string): Keyframe {
  return {
    left: `${rect.x}px`,
    top: `${rect.y}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    borderRadius: radius,
  };
}

/** Snapshot an already decoded photo without downloading, persisting or reading back image bytes. */
function snapshot(source: HTMLImageElement): HTMLCanvasElement | undefined {
  if (!source.complete || !source.naturalWidth || !source.naturalHeight) return;
  const rect = source.getBoundingClientRect();
  if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > window.innerHeight) return;
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 960 / Math.max(source.naturalWidth, source.naturalHeight));
  canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  } catch {
    return;
  }
  const style = getComputedStyle(source);
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset["linkedPhotoSnapshot"] = "";
  Object.assign(canvas.style, {
    position: "fixed",
    pointerEvents: "none",
    zIndex: "35",
    margin: "0",
    maxWidth: "none",
    maxHeight: "none",
    objectFit: style.objectFit || "cover",
    objectPosition: style.objectPosition || "center",
    ...photoFrame(rect, style.borderRadius || "0px"),
  });
  document.body.append(canvas);
  return canvas;
}

/** Move the original photo alongside the immediately visible destination layout. */
export function installLinkedProfileMotion(router: Pick<AnyRouter, "subscribe">) {
  if (typeof document === "undefined") return;
  let pending: Pending | undefined;
  let overlay: HTMLCanvasElement | undefined;
  let frame: number | undefined;
  let observer: MutationObserver | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let removeLoad: (() => void) | undefined;
  let hiddenTarget: HTMLImageElement | undefined;
  let animations: Animation[] = [];

  function stopWaiting() {
    observer?.disconnect();
    observer = undefined;
    if (timeout !== undefined) clearTimeout(timeout);
    timeout = undefined;
    removeLoad?.();
    removeLoad = undefined;
  }

  function clearVisuals() {
    document.documentElement.removeAttribute("data-ob-linked-phase");
    overlay?.remove();
    overlay = undefined;
    if (hiddenTarget) hiddenTarget.style.removeProperty("visibility");
    hiddenTarget = undefined;
  }

  function cancel() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    stopWaiting();
    animations.forEach((animation) => animation.cancel());
    animations = [];
    clearVisuals();
    pending = undefined;
  }

  function finish() {
    stopWaiting();
    clearVisuals();
  }

  function reveal(motion: Pending, target?: HTMLImageElement) {
    stopWaiting();
    if (!enabled()) {
      finish();
      return;
    }
    const stage = motion.direction === "open" ? profileStage(motion.entry.binId) : undefined;
    const details = stage?.querySelector<HTMLElement>("[data-linked-profile-details]");
    if (details && typeof details.animate === "function") {
      animations.push(
        details.animate([{ opacity: 0.85 }, { opacity: 1 }], { duration: 180, easing: "ease-out" }),
      );
    }
    if (!overlay || !target || typeof overlay.animate !== "function") {
      // Never perform a delayed expansion when the original photo isn't available.
      finish();
      return;
    }
    const rect = target.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > window.innerHeight) {
      finish();
      return;
    }
    if (motion.direction === "return") {
      hiddenTarget = target;
      target.style.visibility = "hidden";
    }
    document.documentElement.dataset["obLinkedPhase"] = "moving";
    const style = getComputedStyle(target);
    const start = photoFrame(overlay.getBoundingClientRect(), overlay.style.borderRadius);
    const end = photoFrame(rect, style.borderRadius || "0px");
    // Interpolate the photo box rather than stretching pixels (object-fit preserves proportions).
    const flight = overlay.animate([start, end], {
      duration: DURATION,
      easing: "cubic-bezier(.2,.75,.25,1)",
      fill: "forwards",
    });
    animations.push(flight);
    const land = () => {
      // The full-resolution image may still be downloading. Keep the original
      // photo in the final layout, not floating on the viewport or delaying the page.
      const host = target.closest<HTMLElement>("[data-linked-photo-host]");
      if (motion.direction !== "open" || target.complete || !host || !overlay) {
        finish();
        return;
      }
      stopWaiting();
      flight.onfinish = null;
      flight.cancel();
      Object.assign(overlay.style, {
        position: "absolute",
        left: "0",
        top: "0",
        width: "100%",
        height: "100%",
        zIndex: "1",
        borderRadius: style.borderRadius || "0px",
        objectFit: "contain",
      });
      host.append(overlay);
      const loaded = () => finish();
      target.addEventListener("load", loaded, { once: true });
      target.addEventListener("error", loaded, { once: true });
      removeLoad = () => {
        target.removeEventListener("load", loaded);
        target.removeEventListener("error", loaded);
      };
      timeout = setTimeout(finish, 4000);
    };
    flight.onfinish = land;
    timeout = setTimeout(land, DURATION + 100);
  }

  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", (event) => {
    if (event.matches) cancel();
  });

  router.subscribe("onBeforeNavigate", ({ fromLocation, toLocation }) => {
    cancel();
    if (!enabled()) return;
    const pair = linkedProfilePair(fromLocation, toLocation);
    if (!pair) return;
    const source =
      pair.direction === "open"
        ? linkedSourcePhoto(pair.entry.binId, pair.entry.source)
        : profilePhoto(pair.entry.binId);
    if (source) overlay = snapshot(source);
    if (pair.direction === "open" && overlay)
      document.documentElement.dataset["obLinkedPhase"] = "waiting";
    pending = pair;
    // Fail open even if a route fails to resolve or loading is interrupted.
    timeout = setTimeout(() => {
      pending = undefined;
      finish();
    }, 1800);
  });

  router.subscribe("onResolved", ({ toLocation }) => {
    const motion = pending;
    pending = undefined;
    if (!motion || !enabled()) {
      finish();
      return;
    }
    const expected =
      motion.direction === "open"
        ? `/bin/${encodeURIComponent(motion.entry.binId)}`
        : motion.entry.origin;
    if (toLocation.pathname.replace(/\/$/, "") !== expected.replace(/\/$/, "")) {
      finish();
      return;
    }
    stopWaiting();
    frame = requestAnimationFrame(() => {
      frame = undefined;
      const find = () => {
        if (!enabled()) {
          finish();
          return;
        }
        const target =
          motion.direction === "open"
            ? profilePhoto(motion.entry.binId)
            : linkedSourcePhoto(motion.entry.binId, motion.entry.source);
        const stage = motion.direction === "open" ? profileStage(motion.entry.binId) : undefined;
        if (stage && !overlay) {
          reveal(motion);
          return;
        }
        if (!target) return;
        // The source snapshot is already decoded. Move as soon as the final
        // layout exists; the full-size request must not gate the transition.
        reveal(motion, target);
      };
      observer = new MutationObserver(find);
      observer.observe(document.body, { childList: true, subtree: true });
      timeout = setTimeout(() => reveal(motion), 1200);
      find();
    });
  });
}
