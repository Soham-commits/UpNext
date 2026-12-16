// Keep Vite's listening socket open when a server dependency changes.
// Only the development server imports this module.
import { createApi } from "./api.js";

export function attach(server) {
  let api = createApi();
  server.middlewares.use((req, res, next) => api.handle(req, res, next));
  server.httpServer.once("close", () => api.close());
  if (import.meta.hot) {
    import.meta.hot.accept("./api.js", (updated) => {
      if (!updated) return;
      const replacement = updated.createApi();
      api.close();
      api = replacement;
      server.ws.send({ type: "custom", event: "upnext:boards-updated" });
    });
  }
}
