// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { fileURLToPath } from "node:url";

const ciBranch = process.env["WORKERS_CI_BRANCH"];
const forceIsolated = process.env["ONLYBINS_ISOLATED_TEST"] === "1";
if (ciBranch === "main" && forceIsolated) {
  throw new Error(
    "Refusing to build an isolated test client for the production branch.",
  );
}
const isolatedTest = forceIsolated || (!!ciBranch && ciBranch !== "main");

export default defineConfig({
  vite: {
    resolve: {
      alias: isolatedTest
        ? [
            {
              find: /^@\/integrations\/supabase\/client$/,
              replacement: fileURLToPath(
                new URL(
                  "./src/lib/isolated-supabase-client.ts",
                  import.meta.url,
                ),
              ),
            },
          ]
        : [],
    },
    define: {
      "import.meta.env.VITE_ONLYBINS_ISOLATED_TEST": JSON.stringify(
        isolatedTest ? "true" : "false",
      ),
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
