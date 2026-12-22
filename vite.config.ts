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
import { execFileSync } from "node:child_process";
import type { ConfigEnv } from "vite";

const ciBranch = process.env["WORKERS_CI_BRANCH"];
const forceIsolated = process.env["ONLYBINS_ISOLATED_TEST"] === "1";
if (ciBranch === "main" && forceIsolated) {
  throw new Error("Refusing to build an isolated test client for the production branch.");
}
const isolatedTest = forceIsolated || (!!ciBranch && ciBranch !== "main");

let previewRevision = "";
if (isolatedTest) {
  try {
    previewRevision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  } catch {
    /* local builds without git */
  }
}

const appConfig = defineConfig({
  plugins: [
    {
      name: "onlybins-nitro-code-splitting",
      apply: "build",
      configEnvironment(name, config) {
        if (name !== "nitro") return;
        // The Cloudflare preset still supplies Rollup's old flag alongside
        // Rolldown's splitting rules. Keep those rules and their chunk groups.
        const output = config.build?.rolldownOptions?.output;
        if (
          output &&
          !Array.isArray(output) &&
          output.codeSplitting &&
          output.inlineDynamicImports === false
        ) {
          delete output.inlineDynamicImports;
        }
      },
    },
  ],
  vite: {
    resolve: {
      tsconfigPaths: true,
      alias: isolatedTest
        ? [
            {
              find: /^@\/integrations\/supabase\/client$/,
              replacement: fileURLToPath(
                new URL("./src/lib/isolated-supabase-client.ts", import.meta.url),
              ),
            },
          ]
        : [],
    },
    define: {
      "import.meta.env.VITE_ONLYBINS_PREVIEW_REVISION": JSON.stringify(previewRevision),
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

export default async function onlyBinsConfig(env: ConfigEnv) {
  const config = await appConfig(env);
  // The shared preset still adds its own resolver. Use Vite's native resolver
  // once, retaining the explicit test-client alias above.
  if (config.plugins) {
    config.plugins = config.plugins.filter(
      (plugin) => !plugin || !("name" in plugin) || plugin.name !== "vite-tsconfig-paths",
    );
  }
  return config;
}
