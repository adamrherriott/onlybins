import { useEffect, useRef } from "react";
import { useRouter } from "@tanstack/react-router";

/** Only public route code, never loaders, auth checks or speculative database/image reads. */
const publicRoutes = [
  "/",
  "/map",
  "/binboard",
  "/binfluencers",
  "/bin/$id",
  "/collections/$kind/$slug",
] as const;
type PublicRoute = (typeof publicRoutes)[number];

type Network = { saveData?: boolean; effectiveType?: string };
export function canWarmRoute(network: Network | undefined, online: boolean) {
  return (
    online && !network?.saveData && !["slow-2g", "2g", "3g"].includes(network?.effectiveType ?? "")
  );
}

export function useRouteChunkWarmup() {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function cancel() {
    clearTimeout(timer.current);
    timer.current = undefined;
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function schedule(id: string) {
    cancel();
    const routeId = publicRoutes.find((route): route is PublicRoute => route === id);
    if (!routeId) return;
    timer.current = setTimeout(() => {
      const connection = (navigator as Navigator & { connection?: Network }).connection;
      if (!canWarmRoute(connection, navigator.onLine) || document.visibilityState === "hidden")
        return;
      const route = router.routesById?.[routeId];
      if (route) {
        // The router deduplicates chunk imports. No route preload/loader invocation.
        void router.loadRouteChunk(route)?.catch(() => {
          // A real navigation owns the existing error and stale-chunk recovery.
        });
      }
    }, 180);
  }

  return (id: string) => ({
    onPointerEnter: (event: React.PointerEvent) => {
      if (event.pointerType === "mouse" || event.pointerType === "pen") schedule(id);
    },
    onPointerLeave: cancel,
    onFocus: () => schedule(id),
    onBlur: cancel,
    onClick: cancel,
  });
}
