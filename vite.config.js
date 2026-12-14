import { defineConfig } from "vite";
import { resolve } from "node:path";

async function attachApi(server) {
  const { createApi } = await import("./server/api.js");
  const api = createApi();
  server.middlewares.use(api.handle);
  server.httpServer?.once("close", api.close);
}

const jsx = { runtime: "automatic", importSource: "preact" };

export default defineConfig({
  plugins: [{ name: "upnext", configureServer: attachApi, configurePreviewServer: attachApi }],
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
