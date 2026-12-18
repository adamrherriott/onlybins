import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { defaultBinProfileTransition } from "./lib/bin-profile-transition";
import { installLinkedProfileMotion } from "./lib/linked-profile-motion";
import { installMainNavigationMotion } from "./lib/main-navigation-motion";
import { installMobileProfileMotion } from "./lib/mobile-profile-motion";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultViewTransition: defaultBinProfileTransition() ?? false,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
  });

  installMobileProfileMotion(router);
  installMainNavigationMotion(router);
  installLinkedProfileMotion(router);
  return router;
};
