import { defineConfig } from "vite";
import { resolve } from "node:path";
import { rolePages } from "./scripts/role-pages.js";

async function attachDevApi(server) {
  const { attach } = await server.environments.ssr.runner.import("/server/dev.js");
  attach(server);
}

async function attachPreviewApi(server) {
  // A literal import would pull the API into Vite's config dependencies,
  // restarting the entire HTTP server on every edit to a shared module.
  const entry = new URL("./server/api.js", import.meta.url);
  const { createApi } = await import(entry.href);
  const api = createApi();
  server.middlewares.use(api.handle);
  server.httpServer?.once("close", api.close);
}

const jsx = { runtime: "automatic", importSource: "preact" };

export default defineConfig({
  plugins: [
    { name: "upnext", configureServer: attachDevApi, configurePreviewServer: attachPreviewApi },
    rolePages(),
  ],
  oxc: { jsx },
  optimizeDeps: { rolldownOptions: { transform: { jsx } } },
  server: {
    fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.upnext/**", "**/*.sqlite*"] },
    watch: { ignored: ["**/.upnext/**"] },
  },
  build: {
    rolldownOptions: {
      input: { landing: resolve("index.html"), workspace: resolve("app/index.html") },
      output: {
        // The 2D renderer can skip both Three.js chunks entirely.
        codeSplitting: {
          groups: [
            { name: "three-core", test: /three\/build\/three\.core\.js$/ },
            { name: "three-webgl", test: /three\/build\/three\.module\.js$/ },
          ],
        },
      },
    },
  },
});
