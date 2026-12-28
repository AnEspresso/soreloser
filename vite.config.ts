import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { APP_NAME } from "./src/app.ts";

const manifest = JSON.stringify({
  name: APP_NAME,
  short_name: APP_NAME,
  start_url: "./",
  scope: "./",
  display: "standalone",
  background_color: "#12110f",
  theme_color: "#12110f",
  icons: [
    { src: "./icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "./icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "./icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
});

/** Which build this is. The page asks for version.json now and then, and moves over when the two differ. */
const BUILD = (process.env.GITHUB_SHA ?? `local-${Date.now()}`).slice(0, 20);

function version(): Plugin {
  return {
    name: "version",
    apply: "build",
    config: () => ({ define: { __BUILD__: JSON.stringify(BUILD) } }),
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ build: BUILD }) });
    },
  };
}

/** Puts the app's name in the page and in the home-screen manifest, so it lives in one place. */
function appName(): Plugin {
  return {
    name: "app-name",
    transformIndexHtml: (html) => html.replaceAll("%APP_NAME%", APP_NAME),
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url?.endsWith("/manifest.webmanifest")) return next();
        response.setHeader("content-type", "application/manifest+json");
        response.end(manifest);
      });
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "manifest.webmanifest", source: manifest });
    },
  };
}

export default defineConfig({
  // Relative, so the same build works at /soreloser/, at any other path, and at the root of a domain.
  base: "./",
  // The licenses of everything bundled go out with the site.
  build: { license: { fileName: "licenses.md" } },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  plugins: [appName(), version(), tailwindcss(), react()],
});
