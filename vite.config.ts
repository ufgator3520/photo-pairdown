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
import { VitePWA } from "vite-plugin-pwa";

// BASE_PATH lets a fork serve the app from a sub-folder (GitHub Pages: "/<repo-name>/").
const base = process.env["BASE_PATH"] ?? "/";

export default defineConfig({
  vite: {
    base,
    plugins: [
      // A worker that caches nothing: it only loads public/share-target.js, which receives
      // photos from Android's Share menu. Registered by src/lib/pwa/register.ts alone.
      VitePWA({
        outDir: "dist/client",
        filename: "sw.js",
        manifest: false,
        injectRegister: null,
        registerType: "autoUpdate",
        devOptions: { enabled: false },
        workbox: {
          globPatterns: [],
          // The generator refuses to write a worker with no rule at all; this one caches nothing.
          runtimeCaching: [{ urlPattern: /manifest\.webmanifest$/, handler: "NetworkOnly" }],
          navigateFallback: null,
          importScripts: ["share-target.js"],
        },
      }),
    ],
  },
  // Lovable pins these folders in its own builds. Pin them outside it too: otherwise Nitro
  // writes the prerendered home page to .output/public, while GitHub Pages uploads dist/client.
  nitro: {
    output: { dir: "dist", publicDir: "dist/client", serverDir: "dist/server" },
  },
  tanstackStart: {
    // The app is one static page with no server work, so it is prerendered to plain HTML.
    pages: [{ path: "/" }],
    prerender: { enabled: true, autoStaticPathsDiscovery: false },
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
