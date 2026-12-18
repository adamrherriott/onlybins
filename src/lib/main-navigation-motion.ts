import type { AnyRouter } from "@tanstack/react-router";

const mainPaths = new Set([
  "/",
  "/map",
  "/speed-dating",
  "/upload",
  "/binboard",
  "/binfluencers",
  "/my-onlybins",
  "/admin",
]);

/** A short reveal for section changes, not query tabs or individual bin/profile routes. */
export function isMainSectionChange(from?: string, to?: string): boolean {
  if (!from || !to) return false;
  const normalise = (path: string) => path.replace(/\/$/, "") || "/";
  const a = normalise(from);
  const b = normalise(to);
  return a !== b && mainPaths.has(a) && mainPaths.has(b);
}

export function installMainNavigationMotion(router: Pick<AnyRouter, "subscribe">): void {
  if (typeof document === "undefined") return;
  let animation: Animation | undefined;
  const cancel = () => {
    animation?.cancel();
    animation = undefined;
  };
  window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", (event) => {
    if (event.matches) cancel();
  });

  router.subscribe("onBeforeNavigate", cancel);
  router.subscribe("onRendered", ({ fromLocation, toLocation }) => {
    cancel();
    if (
      !isMainSectionChange(fromLocation?.pathname, toLocation.pathname) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const content = document.querySelector<HTMLElement>("[data-main-section-content]");
    if (typeof content?.animate !== "function") return;
    animation = content.animate([{ opacity: 0.86 }, { opacity: 1 }], {
      duration: 160,
      easing: "ease-out",
    });
  });
}
